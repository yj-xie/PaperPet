# -*- coding: utf-8 -*-
"""纸读 PaperPet 一键安装程序。

功能：
1. 将内置的 PaperPet 桌面应用安装到本机（默认 %LOCALAPPDATA%\\Programs\\PaperPet）。
2. 在桌面与开始菜单创建快捷方式。
3. 自动为 Zotero 安装 PaperPet Bridge 桥接插件。
4. 可选安装完成后立即启动。

本程序以 PyInstaller onefile 打包，内置 payload.tar.xz（裁剪后的 Electron 应用）
与 paperpet-bridge.xpi（Zotero 桥接插件）。
"""

import json
import os
import queue
import re
import shutil
import subprocess
import sys
import tarfile
import threading
import time
import uuid
import winreg

APP_NAME = "纸读 PaperPet"
APP_VERSION = "1.0.2"
APP_PUBLISHER = "PaperPet"
EXE_NAME = "PaperPet.exe"
PLUGIN_ID = "paperpet@local"
CREATE_NO_WINDOW = 0x08000000


# --------------------------------------------------------------------------- #
# 路径与基础工具
# --------------------------------------------------------------------------- #
def resource_path(name):
    """返回打包资源路径（onefile 运行时位于 _MEIPASS 临时目录）。"""
    base = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base, name)


def default_install_dir():
    base = os.environ.get("LOCALAPPDATA") or os.path.expanduser(r"~\AppData\Local")
    return os.path.join(base, "Programs", "PaperPet")


def normalize_install_dir(path):
    """校验并归一化用户自定义的安装目录，拒绝可能导致误删的危险路径。"""
    raw = str(path or "").strip().strip('"')
    if not raw:
        raise ValueError("安装路径不能为空。")
    target = os.path.abspath(os.path.expanduser(raw))
    _drive, tail = os.path.splitdrive(target)
    if not tail or not tail.strip("\\/"):
        raise ValueError("不能直接安装到磁盘根目录，请选择一个子文件夹。")
    if any(ch in target for ch in '<>|"?*'):
        raise ValueError("安装路径包含 Windows 不允许的字符。")
    lowered = target.lower().rstrip("\\/")
    system_root = (os.environ.get("SystemRoot") or r"C:\Windows").lower().rstrip("\\/")
    if lowered == system_root or lowered.startswith(system_root + os.sep):
        raise ValueError("不能安装到系统目录（Windows）中。")
    exact_blocked = [
        os.environ.get("ProgramFiles"),
        os.environ.get("ProgramFiles(x86)"),
        os.environ.get("ProgramData"),
        os.environ.get("USERPROFILE"),
        os.environ.get("PUBLIC"),
    ]
    for item in exact_blocked:
        if item and lowered == item.lower().rstrip("\\/"):
            raise ValueError("请不要直接安装到该目录，请选择它下面的子文件夹。")
    return target


def prepare_install_dir(path):
    """归一化并准备安装目录；只允许覆盖已存在的 PaperPet 安装。"""
    target = normalize_install_dir(path)
    if os.path.isdir(target):
        existing = os.listdir(target)
        if existing:
            if not os.path.exists(os.path.join(target, EXE_NAME)):
                raise ValueError(
                    "目标文件夹不为空，且不像已有的 PaperPet 安装目录。"
                    "请选择空文件夹或新建文件夹。"
                )
            if paperpet_is_running():
                raise ValueError(
                    "「纸读 PaperPet」正在运行，会占用安装目录里的文件。"
                    "请先完全退出纸读（含托盘图标）后再安装。"
                )
            try:
                remove_tree(target)
            except OSError as error:
                raise ValueError(
                    "无法删除旧的安装目录，可能有文件被占用。"
                    "请关闭纸读、Zotero 或正在浏览该文件夹的程序后重试。"
                ) from error
    os.makedirs(target, exist_ok=True)
    return target


def appdata_dir():
    return os.environ.get("APPDATA") or os.path.expanduser(r"~\AppData\Roaming")


def run_hidden(args):
    return subprocess.run(
        args,
        capture_output=True,
        text=True,
        errors="ignore",
        creationflags=CREATE_NO_WINDOW,
    )


# --------------------------------------------------------------------------- #
# Zotero 插件安装（与 electron/main.js 中 installPlugin 保持一致）
# --------------------------------------------------------------------------- #
def zotero_is_running():
    try:
        out = run_hidden(["tasklist", "/FI", "IMAGENAME eq zotero.exe", "/NH"])
        return "zotero.exe" in (out.stdout or "").lower()
    except Exception:
        return False


def paperpet_is_running():
    try:
        out = run_hidden(["tasklist", "/FI", "IMAGENAME eq PaperPet.exe", "/NH"])
        return "paperpet.exe" in (out.stdout or "").lower()
    except Exception:
        return False


def stop_paperpet():
    """结束所有 PaperPet 进程，等待其释放安装目录文件。"""
    try:
        run_hidden(["taskkill", "/IM", "PaperPet.exe", "/F"])
    except Exception:
        return False
    for _ in range(10):
        if not paperpet_is_running():
            return True
        time.sleep(0.3)
    return not paperpet_is_running()


def find_zotero_profile():
    profiles_ini = os.path.join(appdata_dir(), "Zotero", "Zotero", "profiles.ini")
    try:
        with open(profiles_ini, "r", encoding="utf-8", errors="ignore") as handle:
            ini = handle.read()
    except OSError:
        return None
    fallback = None
    for block in (b.strip() for b in ini.split("[")):
        path_match = re.search(r"Path=(.+)", block)
        if not path_match:
            continue
        raw = path_match.group(1).strip()
        target = raw if os.path.isabs(raw) else os.path.join(os.path.dirname(profiles_ini), raw)
        if re.search(r"Default\s*=\s*1", block, re.IGNORECASE):
            return target
        if fallback is None:
            fallback = target
    return fallback


def find_zotero_exe():
    """定位 zotero.exe：优先运行进程路径，其次 zotero:// 协议注册表，最后常见安装位置兜底。"""
    try:
        out = run_hidden(
            ["wmic", "process", "where", "name='zotero.exe'", "get", "ExecutablePath", "/value"]
        )
        match = re.search(r"ExecutablePath=(.+)", out.stdout or "")
        if match:
            candidate = match.group(1).strip()
            if candidate and os.path.exists(candidate):
                return candidate
    except Exception:
        pass
    for hive, sub in (
        (winreg.HKEY_CLASSES_ROOT, r"zotero\shell\open\command"),
        (winreg.HKEY_CURRENT_USER, r"Software\Classes\zotero\shell\open\command"),
    ):
        try:
            with winreg.OpenKey(hive, sub) as key:
                value, _ = winreg.QueryValueEx(key, "")
            match = re.search(r'"([^"]+zotero\.exe)"', value, re.IGNORECASE) or re.search(
                r"([A-Za-z]:\\[^\"]*zotero\.exe)", value, re.IGNORECASE
            )
            if match and os.path.exists(match.group(1)):
                return match.group(1)
        except Exception:
            pass
    for base in (
        os.environ.get("ProgramFiles"),
        os.environ.get("ProgramFiles(x86)"),
        os.environ.get("LOCALAPPDATA"),
    ):
        if base:
            candidate = os.path.join(base, "Zotero", "zotero.exe")
            if os.path.exists(candidate):
                return candidate
    return None


def wait_zotero_exit(timeout_seconds):
    deadline = time.time() + timeout_seconds
    while time.time() < deadline:
        if not zotero_is_running():
            return True
        time.sleep(0.3)
    return not zotero_is_running()


def close_zotero():
    """优雅关闭 Zotero，超时再强制结束；返回是否已完全退出。"""
    if not zotero_is_running():
        return True
    try:
        run_hidden(["taskkill", "/IM", "zotero.exe"])
    except Exception:
        pass
    if wait_zotero_exit(8):
        return True
    try:
        run_hidden(["taskkill", "/IM", "zotero.exe", "/F", "/T"])
    except Exception:
        pass
    return wait_zotero_exit(4)


def launch_zotero(exe):
    if not exe or not os.path.exists(exe):
        return False
    try:
        subprocess.Popen([exe], close_fds=True)
        return True
    except Exception:
        return False


def extension_entry(xpi_path):
    file_uri = "file:///" + xpi_path.replace("\\", "/")
    return {
        "id": PLUGIN_ID,
        "syncGUID": "{" + str(uuid.uuid4()) + "}",
        "version": APP_VERSION,
        "type": "extension",
        "loader": None,
        "updateURL": None,
        "installOrigins": None,
        "manifestVersion": 2,
        "optionsURL": None,
        "optionsType": None,
        "optionsBrowserStyle": True,
        "aboutURL": None,
        "defaultLocale": {
            "name": "PaperPet Bridge",
            "description": "Tells PaperPet which paper you are reading in Zotero.",
            "creator": "PaperPet",
            "homepageURL": None,
        },
        "visible": True,
        "active": True,
        "userDisabled": False,
        "appDisabled": False,
        "embedderDisabled": False,
        "installDate": 0,
        "updateDate": 0,
        "applyBackgroundUpdates": 1,
        "path": xpi_path,
        "skinnable": False,
        "sourceURI": file_uri,
        "releaseNotesURI": None,
        "softDisabled": False,
        "foreignInstall": False,
        "strictCompatibility": True,
        "locales": [],
        "targetApplications": [
            {"id": "zotero@zotero.org", "minVersion": "7.0", "maxVersion": "10.0.*"}
        ],
        "targetPlatforms": [],
        "signedState": 0,
        "signedTypes": [],
        "signedDate": None,
        "seen": True,
        "dependencies": [],
        "incognito": "spanning",
        "userPermissions": {"permissions": [], "origins": [], "data_collection": []},
        "optionalPermissions": {"permissions": [], "origins": [], "data_collection": []},
        "requestedPermissions": {"permissions": [], "origins": [], "data_collection": []},
        "icons": {"48": "icon.png", "96": "icon.png"},
        "iconURL": None,
        "blocklistAttentionDismissed": False,
        "blocklistState": 0,
        "blocklistURL": None,
        "startupData": None,
        "hidden": False,
        "installTelemetryInfo": {"source": "about:addons", "method": "install-from-file"},
        "recommendationState": None,
        "rootURI": "jar:" + file_uri + "!/",
        "location": "app-profile",
    }


def install_zotero_plugin():
    xpi = resource_path("paperpet-bridge.xpi")
    if not os.path.exists(xpi):
        return {"ok": False, "error": "安装包内缺少桥接插件文件 (paperpet-bridge.xpi)。"}
    profile = find_zotero_profile()
    if not profile or not os.path.isdir(profile):
        return {
            "ok": False,
            "error": "未找到 Zotero 配置目录。请确认已安装 Zotero 7 及以上版本，并至少启动过一次。",
        }

    # Zotero 运行时会覆盖 extensions.json，导致写入无效。这里自动关闭 Zotero，
    # 装好后再自动重新打开，整个安装无需用户手动干预。
    was_running = zotero_is_running()
    zotero_exe = find_zotero_exe() if was_running else None
    if was_running:
        if not close_zotero():
            return {
                "ok": False,
                "needsClosed": True,
                "error": "无法自动关闭 Zotero，请手动完全退出（含系统托盘图标）后重试。",
            }
        time.sleep(0.8)

    try:
        ext_dir = os.path.join(profile, "extensions")
        os.makedirs(ext_dir, exist_ok=True)
        target = os.path.join(ext_dir, PLUGIN_ID + ".xpi")
        shutil.copyfile(xpi, target)

        registry = os.path.join(profile, "extensions.json")
        data = {"schemaVersion": 37, "addons": []}
        if os.path.exists(registry):
            try:
                with open(registry, "r", encoding="utf-8") as handle:
                    data = json.load(handle)
            except Exception:
                if was_running:
                    launch_zotero(zotero_exe or find_zotero_exe())
                return {"ok": False, "error": "Zotero 的插件索引无法解析，请手动安装。"}
            shutil.copyfile(registry, registry + ".paperpet.bak")

        addons = [
            addon
            for addon in (data.get("addons") or [])
            if isinstance(addon, dict) and addon.get("id") != PLUGIN_ID
        ]
        entry = extension_entry(target)
        now_ms = int(time.time() * 1000)
        entry["installDate"] = now_ms
        entry["updateDate"] = now_ms
        addons.append(entry)
        data["addons"] = addons
        with open(registry, "w", encoding="utf-8") as handle:
            json.dump(data, handle, ensure_ascii=False, separators=(",", ":"))

        restarted = False
        if was_running:
            time.sleep(0.4)
            restarted = launch_zotero(zotero_exe or find_zotero_exe())
        return {"ok": True, "target": target, "profile": profile, "restarted": restarted}
    except Exception as error:  # noqa: BLE001
        if was_running:
            launch_zotero(zotero_exe or find_zotero_exe())
        return {"ok": False, "error": "插件安装失败：%s" % error}


# --------------------------------------------------------------------------- #
# 安装主体步骤
# --------------------------------------------------------------------------- #
def remove_tree(path):
    if os.path.isdir(path):
        shutil.rmtree(path)


def extract_payload(dest, on_member):
    payload = resource_path("payload.tar.xz")
    if not os.path.exists(payload):
        raise FileNotFoundError("安装包内缺少应用数据 (payload.tar.xz)。")
    os.makedirs(dest, exist_ok=True)
    with tarfile.open(payload, "r:xz") as tar:
        members = tar.getmembers()
        total = len(members)
        for index, member in enumerate(members):
            tar.extract(member, dest)
            if on_member:
                on_member(index + 1, total, member.name)


def directory_size_kb(path):
    total = 0
    for root, _dirs, files in os.walk(path):
        for name in files:
            try:
                total += os.path.getsize(os.path.join(root, name))
            except OSError:
                pass
    return total // 1024


def _ps_quote(value):
    """把路径安全地放进 PowerShell 单引号字符串，防止引号注入。"""
    return "'" + str(value).replace("'", "''") + "'"


def create_shortcuts(install_dir):
    target = os.path.join(install_dir, EXE_NAME)
    icon = os.path.join(install_dir, "resources", "app", "assets", "icon.ico")
    icon_location = icon if os.path.exists(icon) else target + ",0"
    script = (
        "$ws = New-Object -ComObject WScript.Shell\r\n"
        "$desktop = [Environment]::GetFolderPath('Desktop')\r\n"
        "$programs = [Environment]::GetFolderPath('Programs')\r\n"
        "foreach ($dir in @($desktop, $programs)) {\r\n"
        "  $lnk = Join-Path $dir '纸读 PaperPet.lnk'\r\n"
        "  $sc = $ws.CreateShortcut($lnk)\r\n"
        "  $sc.TargetPath = %s\r\n"
        "  $sc.Arguments = '--no-sandbox'\r\n"
        "  $sc.WorkingDirectory = %s\r\n"
        "  $sc.IconLocation = %s\r\n"
        "  $sc.Description = '纸读 PaperPet · Zotero 论文陪读桌宠'\r\n"
        "  $sc.Save()\r\n"
        "}\r\n"
        % (_ps_quote(target), _ps_quote(install_dir), _ps_quote(icon_location))
    )
    result = run_hidden(
        ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script]
    )
    if result.returncode != 0:
        raise RuntimeError("创建快捷方式失败：" + (result.stderr or "").strip())


def write_uninstaller(install_dir):
    uninstall = os.path.join(install_dir, "卸载纸读.cmd")
    content = (
        "@echo off\r\n"
        "chcp 65001 >nul\r\n"
        "reg delete \"HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\PaperPet\" /f >nul 2>&1\r\n"
        "powershell -NoProfile -Command \"$d=[Environment]::GetFolderPath('Desktop');"
        "$p=[Environment]::GetFolderPath('Programs');"
        "Remove-Item (Join-Path $d '纸读 PaperPet.lnk') -ErrorAction SilentlyContinue;"
        "Remove-Item (Join-Path $p '纸读 PaperPet.lnk') -ErrorAction SilentlyContinue\" >nul 2>&1\r\n"
        "start \"\" /b cmd /c \"ping 127.0.0.1 -n 3 >nul & rmdir /s /q \"\"%~dp0\"\"\"\r\n"
        "exit\r\n"
    )
    with open(uninstall, "w", encoding="utf-8", newline="") as handle:
        handle.write(content)
    return uninstall


def write_registry(install_dir, uninstall_cmd):
    try:
        key_path = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\PaperPet"
        key = winreg.CreateKey(winreg.HKEY_CURRENT_USER, key_path)
        values = {
            "DisplayName": APP_NAME,
            "DisplayVersion": APP_VERSION,
            "Publisher": APP_PUBLISHER,
            "DisplayIcon": os.path.join(install_dir, EXE_NAME),
            "InstallLocation": install_dir,
            "UninstallString": 'cmd /c ""%s""' % uninstall_cmd,
            "EstimatedSize": directory_size_kb(install_dir),
            "NoModify": 1,
            "NoRepair": 1,
        }
        for name, value in values.items():
            if isinstance(value, int):
                winreg.SetValueEx(key, name, 0, winreg.REG_DWORD, value)
            else:
                winreg.SetValueEx(key, name, 0, winreg.REG_SZ, value)
        winreg.CloseKey(key)
    except Exception:
        pass


def perform_install(install_dir, want_plugin, post_status, post_progress):
    post_status("正在准备安装目录…")
    if paperpet_is_running():
        stop_paperpet()
    install_dir = prepare_install_dir(install_dir)

    post_status("正在解压应用文件（首次安装约需半分钟）…")

    def on_member(done, total, name):
        post_progress(done, total, name)

    extract_payload(install_dir, on_member)

    post_status("正在创建桌面与开始菜单快捷方式…")
    create_shortcuts(install_dir)
    uninstall_cmd = write_uninstaller(install_dir)
    write_registry(install_dir, uninstall_cmd)

    plugin_result = None
    if want_plugin:
        post_status("正在为 Zotero 安装桥接插件…")
        plugin_result = install_zotero_plugin()
        if plugin_result.get("ok"):
            post_status("Zotero 桥接插件安装完成。")
        elif plugin_result.get("needsClosed"):
            post_status("已安装 PaperPet，但插件需要先关闭 Zotero 才能安装。")
        else:
            post_status("已安装 PaperPet，但 Zotero 插件未完成：" + plugin_result.get("error", ""))
    else:
        post_status("已跳过 Zotero 插件安装。")

    return {"install_dir": install_dir, "plugin": plugin_result}


def launch_paperpet(install_dir):
    exe = os.path.join(install_dir, EXE_NAME)
    if not os.path.exists(exe):
        return False
    subprocess.Popen([exe, "--no-sandbox"], cwd=install_dir, close_fds=True)
    return True


def _selftest(argv):
    """打包自检：验证内嵌 payload / xpi 存在且能解压出可运行的应用结构。"""
    import tempfile

    out = None
    for item in argv:
        if item.startswith("--selftest-out="):
            out = item.split("=", 1)[1]
    result = {
        "payload": os.path.exists(resource_path("payload.tar.xz")),
        "xpi": os.path.exists(resource_path("paperpet-bridge.xpi")),
        "extract_ok": False,
        "error": None,
    }
    tmp = tempfile.mkdtemp(prefix="ppinst_")
    try:
        extract_payload(tmp, None)
        result["extract_ok"] = os.path.exists(os.path.join(tmp, EXE_NAME)) and os.path.exists(
            os.path.join(tmp, "resources", "app", "electron", "main.js")
        )
    except Exception as error:  # noqa: BLE001
        result["error"] = str(error)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    text = json.dumps(result, ensure_ascii=False)
    if out:
        with open(out, "w", encoding="utf-8") as handle:
            handle.write(text)
    sys.exit(0 if (result["payload"] and result["xpi"] and result["extract_ok"]) else 1)


# --------------------------------------------------------------------------- #
# 图形界面
# --------------------------------------------------------------------------- #
def run_gui():
    import tkinter as tk
    from tkinter import ttk, messagebox, filedialog

    events = queue.Queue()
    state = {"install_dir": default_install_dir(), "done": False}

    root = tk.Tk()
    root.title(APP_NAME + " 安装程序")
    root.configure(bg="#f6f3ea")
    root.geometry("620x520")
    root.resizable(False, False)
    try:
        icon = resource_path("icon.ico")
        if os.path.exists(icon):
            root.iconbitmap(icon)
    except Exception:
        pass

    header = tk.Label(
        root,
        text="🐾  " + APP_NAME,
        font=("Microsoft YaHei UI", 20, "bold"),
        bg="#f6f3ea",
        fg="#3a2f28",
    )
    header.pack(pady=(24, 4))
    subtitle = tk.Label(
        root,
        text="Zotero 论文陪读桌宠 · 一键安装",
        font=("Microsoft YaHei UI", 11),
        bg="#f6f3ea",
        fg="#8a7a6c",
    )
    subtitle.pack()

    info = tk.Label(
        root,
        justify="left",
        anchor="w",
        bg="#fffdf7",
        fg="#4a4038",
        relief="solid",
        bd=1,
        padx=16,
        pady=12,
        font=("Microsoft YaHei UI", 10),
        text=(
            "本程序将自动完成：\n"
            "  1. 把「纸读 PaperPet」安装到本机\n"
            "  2. 在桌面 / 开始菜单创建快捷方式\n"
            "  3. 为 Zotero 安装 PaperPet 桥接插件\n\n"
            "默认安装位置：%s\n"
            "可在下方「安装位置」自定义，或点击「浏览…」选择文件夹。\n"
            "提示：安装插件前请先完全退出 Zotero（含托盘图标）。"
        )
        % default_install_dir(),
    )
    info.pack(fill="x", padx=30, pady=(18, 10))

    path_var = tk.StringVar(value=default_install_dir())

    def browse_install_dir():
        current = path_var.get().strip() or default_install_dir()
        chosen = filedialog.askdirectory(
            initialdir=current,
            title="选择 PaperPet 安装位置",
        )
        if chosen:
            path_var.set(os.path.normpath(chosen))

    path_row = tk.Frame(root, bg="#f6f3ea")
    path_row.pack(fill="x", padx=30, pady=(2, 4))
    path_label = tk.Label(
        path_row,
        text="安装位置",
        bg="#f6f3ea",
        fg="#4a4038",
        font=("Microsoft YaHei UI", 10),
    )
    path_label.pack(side="left")
    path_entry = ttk.Entry(path_row, textvariable=path_var)
    path_entry.pack(side="left", fill="x", expand=True, padx=(10, 8))
    browse_btn = tk.Button(
        path_row,
        text="浏览…",
        font=("Microsoft YaHei UI", 10),
        bg="#d9d2c4",
        fg="#4a4038",
        activebackground="#c7bfae",
        relief="flat",
        padx=12,
        pady=2,
        cursor="hand2",
        command=browse_install_dir,
    )
    browse_btn.pack(side="left")

    progress = ttk.Progressbar(root, mode="determinate", maximum=100)
    progress.pack(fill="x", padx=30, pady=(4, 6))

    status = tk.Label(
        root,
        text="准备就绪，点击下方按钮开始安装。",
        bg="#f6f3ea",
        fg="#5a4f45",
        anchor="w",
        font=("Microsoft YaHei UI", 10),
    )
    status.pack(fill="x", padx=30)

    buttons = tk.Frame(root, bg="#f6f3ea")
    buttons.pack(fill="x", padx=30, pady=(14, 20))

    install_btn = tk.Button(
        buttons,
        text="开始安装",
        font=("Microsoft YaHei UI", 12, "bold"),
        bg="#e08d3c",
        fg="white",
        activebackground="#c9782d",
        activeforeground="white",
        relief="flat",
        padx=24,
        pady=8,
        cursor="hand2",
    )
    install_btn.pack(side="left")

    launch_btn = tk.Button(
        buttons,
        text="打开纸读 PaperPet",
        font=("Microsoft YaHei UI", 11),
        bg="#3a8f6a",
        fg="white",
        activebackground="#317a5a",
        activeforeground="white",
        relief="flat",
        padx=18,
        pady=8,
        state="disabled",
        cursor="hand2",
        command=lambda: launch_paperpet(state["install_dir"]),
    )
    launch_btn.pack(side="left", padx=10)

    close_btn = tk.Button(
        buttons,
        text="退出",
        font=("Microsoft YaHei UI", 11),
        bg="#d9d2c4",
        fg="#4a4038",
        activebackground="#c7bfae",
        relief="flat",
        padx=18,
        pady=8,
        cursor="hand2",
        command=root.destroy,
    )
    close_btn.pack(side="right")

    def post_status(text):
        events.put(("status", text))

    def post_progress(done, total, name):
        events.put(("progress", done, total, name))

    def worker(want_plugin):
        try:
            result = perform_install(
                state["install_dir"], want_plugin, post_status, post_progress
            )
            events.put(("done", result))
        except Exception as error:  # noqa: BLE001
            events.put(("error", str(error)))

    def start_install():
        try:
            target = normalize_install_dir(path_var.get())
            if os.path.isdir(target) and os.listdir(target):
                if not os.path.exists(os.path.join(target, EXE_NAME)):
                    raise ValueError(
                        "目标文件夹不为空，且不像已有的 PaperPet 安装目录。"
                        "请选择空文件夹或新建文件夹。"
                    )
        except ValueError as error:
            messagebox.showerror("安装路径无效", str(error))
            return
        if paperpet_is_running():
            if messagebox.askyesno(
                "请先退出纸读",
                "检测到「纸读 PaperPet」正在运行，它占用了安装目录里的文件，"
                "直接安装会失败。\n\n选「是」：自动结束纸读进程并继续安装；\n"
                "选「否」：取消安装，请手动退出纸读后重试。",
            ):
                if not stop_paperpet():
                    messagebox.showerror("无法结束纸读", "请手动退出纸读 PaperPet 后重试。")
                    return
            else:
                return
        state["install_dir"] = target
        install_btn.config(state="disabled")
        path_entry.config(state="disabled")
        browse_btn.config(state="disabled")
        close_btn.config(state="disabled")
        progress.config(value=0)
        # 自动安装 Zotero 桥接插件；若 Zotero 正在运行，安装中会自动关闭并重新打开它。
        want_plugin = True
        threading.Thread(target=worker, args=(want_plugin,), daemon=True).start()

    install_btn.config(command=start_install)

    def poll():
        try:
            while True:
                event = events.get_nowait()
                if event[0] == "status":
                    status.config(text=event[1])
                elif event[0] == "progress":
                    done, total, name = event[1], event[2], event[3]
                    progress.config(value=int(done * 100 / max(total, 1)))
                    status.config(text="正在安装：%s (%d/%d)" % (name, done, total))
                elif event[0] == "done":
                    progress.config(value=100)
                    state["done"] = True
                    result = event[1]
                    state["install_dir"] = result.get("install_dir") or state["install_dir"]
                    install_btn.config(state="disabled")
                    launch_btn.config(state="normal")
                    close_btn.config(state="normal")
                    plugin = result.get("plugin")
                    if plugin and plugin.get("ok"):
                        tail = (
                            "安装期间已自动重启 Zotero"
                            if plugin.get("restarted")
                            else "重新打开 Zotero 即可生效"
                        )
                        msg = "安装完成！\n\nPaperPet 已安装到：\n%s\n\nZotero 桥接插件已安装，%s。" % (
                            result["install_dir"],
                            tail,
                        )
                    elif plugin and plugin.get("needsClosed"):
                        msg = "PaperPet 已安装完成。\n\n但 Zotero 正在运行，插件未安装。\n请完全退出 Zotero 后，重新运行本安装程序并仅安装插件，或在 PaperPet 设置中再点安装。"
                    elif plugin:
                        msg = "PaperPet 已安装完成。\n\nZotero 插件未安装成功：\n%s" % plugin.get("error", "")
                    else:
                        msg = "PaperPet 已安装完成（未安装 Zotero 插件）。"
                    status.config(text="安装完成。")
                    messagebox.showinfo("安装完成", msg)
                elif event[0] == "error":
                    install_btn.config(state="normal")
                    path_entry.config(state="normal")
                    browse_btn.config(state="normal")
                    close_btn.config(state="normal")
                    progress.config(value=0)
                    status.config(text="安装失败。")
                    messagebox.showerror("安装失败", "安装过程中出现问题：\n\n" + event[1])
        except queue.Empty:
            pass
        root.after(120, poll)

    poll()
    root.mainloop()


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        _selftest(sys.argv)
    else:
        run_gui()