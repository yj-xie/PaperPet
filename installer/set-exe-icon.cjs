/*
 * 将 Windows 可执行文件的图标替换为指定 .ico。
 * 依赖项目已有的 resedit（@electron/packager 的传递依赖），无需额外下载。
 *
 * 用法（用 Electron 的 Node 运行时执行）：
 *   ELECTRON_RUN_AS_NODE=1 electron.exe installer/set-exe-icon.cjs <exe> <icon.ico>
 */
const fs = require("fs");

async function main() {
  const [exePath, iconPath] = process.argv.slice(2);
  if (!exePath || !iconPath) {
    throw new Error("usage: set-exe-icon.cjs <exe> <icon.ico>");
  }
  const resedit = await require("resedit/cjs").load();
  const exe = resedit.NtExecutable.from(fs.readFileSync(exePath));
  const res = resedit.NtExecutableResource.from(exe);
  const groups = resedit.Resource.IconGroupEntry.fromEntries(res.entries);
  if (groups.length !== 1) {
    throw new Error(`无法定位图标组（found ${groups.length}）`);
  }
  const iconFile = resedit.Data.IconFile.from(fs.readFileSync(iconPath));
  resedit.Resource.IconGroupEntry.replaceIconsForResource(
    res.entries,
    groups[0].id,
    groups[0].lang,
    iconFile.icons.map((item) => item.data),
  );
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log(`[icon] 已写入 ${exePath}`);
}

main().catch((error) => {
  console.error("[icon] 失败:", error);
  process.exit(1);
});