# -*- coding: utf-8 -*-
"""构建一键安装程序。

流程：
1. 确保已构建 Zotero 桥接插件 dist/paperpet-bridge.xpi。
2. 从 node_modules/electron/dist 组装裁剪后的 PaperPet 应用（payload）。
3. 用 xz 压缩为 dist/payload.tar.xz。
4. 调用 PyInstaller 生成内置 payload 的单文件安装程序。
5. 输出到仓库根目录：纸读PaperPet-安装程序.exe

用法（源码目录内）：
    python installer/build_installer.py
"""

import os
import shutil
import subprocess
import sys
import tarfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ELECTRON_DIST = os.path.join(ROOT, "node_modules", "electron", "dist")
DIST = os.path.join(ROOT, "dist")
PAYLOAD_DIR = os.path.join(DIST, "payload")
PAYLOAD_XZ = os.path.join(DIST, "payload.tar.xz")
XPI = os.path.join(DIST, "paperpet-bridge.xpi")
BUILD_DIR = os.path.join(ROOT, "installer", "_build")
OUT_EXE_NAME = "纸读PaperPet-安装程序.exe"
KEEP_LOCALES = {"en-US.pak", "zh-CN.pak"}


def log(message):
    print("[build] " + message)


def ensure_plugin():
    if os.path.exists(XPI):
        return
    log("未找到插件，先构建 paperpet-bridge.xpi")
    electron = os.path.join(ELECTRON_DIST, "electron.exe")
    env = dict(os.environ, ELECTRON_RUN_AS_NODE="1")
    subprocess.check_call(
        [electron, os.path.join(ROOT, "scripts", "build-plugin.mjs")], env=env
    )


def apply_icon(exe_path):
    """把 assets/icon.ico 写入 PaperPet.exe，避免桌面/任务栏显示 Electron 默认图标。"""
    log("写入应用图标")
    electron = os.path.join(ELECTRON_DIST, "electron.exe")
    if not os.path.exists(electron):
        log("未找到 Electron 运行时，跳过图标写入")
        return
    env = dict(os.environ, ELECTRON_RUN_AS_NODE="1")
    subprocess.check_call(
        [
            electron,
            os.path.join(ROOT, "installer", "set-exe-icon.cjs"),
            exe_path,
            os.path.join(ROOT, "assets", "icon.ico"),
        ],
        env=env,
    )


def assemble_payload():
    log("组装应用 payload")
    if not os.path.isdir(ELECTRON_DIST):
        raise SystemExit(
            "缺少 node_modules/electron/dist，请先在项目根目录执行 pnpm install（或 npm install）。"
        )
    if os.path.isdir(PAYLOAD_DIR):
        shutil.rmtree(PAYLOAD_DIR)
    os.makedirs(PAYLOAD_DIR)
    shutil.copytree(ELECTRON_DIST, PAYLOAD_DIR, dirs_exist_ok=True)
    paperpet_exe = os.path.join(PAYLOAD_DIR, "PaperPet.exe")
    shutil.move(os.path.join(PAYLOAD_DIR, "electron.exe"), paperpet_exe)
    apply_icon(paperpet_exe)

    # 精简 locale 与多余版权文件以减小体积
    locales = os.path.join(PAYLOAD_DIR, "locales")
    if os.path.isdir(locales):
        for name in os.listdir(locales):
            if name.endswith(".pak") and name not in KEEP_LOCALES:
                os.remove(os.path.join(locales, name))
    for extra in ("LICENSES.chromium.html",):
        path = os.path.join(PAYLOAD_DIR, extra)
        if os.path.exists(path):
            os.remove(path)

    # 去掉默认应用，放入本项目应用
    resources = os.path.join(PAYLOAD_DIR, "resources")
    if os.path.isdir(resources):
        shutil.rmtree(resources)
    app_dir = os.path.join(resources, "app")
    os.makedirs(app_dir)
    for name in ("electron", "src", "assets"):
        shutil.copytree(os.path.join(ROOT, name), os.path.join(app_dir, name))
    shutil.copyfile(os.path.join(ROOT, "package.json"), os.path.join(app_dir, "package.json"))
    shutil.copyfile(XPI, os.path.join(resources, "paperpet-bridge.xpi"))

    total = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(PAYLOAD_DIR) for f in fs)
    log("payload 体积：%.1f MB" % (total / 1024 / 1024))


def compress_payload():
    log("压缩 payload 为 xz（-9）")
    if os.path.exists(PAYLOAD_XZ):
        os.remove(PAYLOAD_XZ)
    with tarfile.open(PAYLOAD_XZ, "w:xz", preset=9) as tar:
        for name in os.listdir(PAYLOAD_DIR):
            tar.add(os.path.join(PAYLOAD_DIR, name), arcname=name)
    size = os.path.getsize(PAYLOAD_XZ)
    log("payload.tar.xz 体积：%.1f MB" % (size / 1024 / 1024))


def build_exe():
    log("调用 PyInstaller 生成单文件安装程序")
    if os.path.isdir(BUILD_DIR):
        shutil.rmtree(BUILD_DIR)
    os.makedirs(BUILD_DIR)
    icon = os.path.join(ROOT, "assets", "icon.ico")
    args = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--clean",
        "--onefile",
        "--windowed",
        "--name",
        "PaperPet-Setup",
        "--icon",
        icon,
        "--distpath",
        os.path.join(BUILD_DIR, "out"),
        "--workpath",
        os.path.join(BUILD_DIR, "work"),
        "--specpath",
        BUILD_DIR,
        "--add-data",
        PAYLOAD_XZ + ";.",
        "--add-data",
        XPI + ";.",
        "--add-data",
        icon + ";.",
        os.path.join(ROOT, "installer", "installer.py"),
    ]
    subprocess.check_call(args)
    produced = os.path.join(BUILD_DIR, "out", "PaperPet-Setup.exe")
    if not os.path.exists(produced):
        raise SystemExit("PyInstaller 未生成预期文件：" + produced)
    final = os.path.join(ROOT, OUT_EXE_NAME)
    shutil.copyfile(produced, final)
    size = os.path.getsize(final)
    log("生成安装程序：%s（%.1f MB）" % (final, size / 1024 / 1024))
    return final


def main():
    ensure_plugin()
    assemble_payload()
    compress_payload()
    build_exe()


if __name__ == "__main__":
    main()