const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');
const { patchExpoRoot } = require('./fix-expo-drive-root.cjs');

function buildRoot(projectRoot, io = {}) {
  const platform = io.platform || process.platform;
  if (platform !== 'win32' || !/[^\x00-\x7F]/.test(projectRoot))
    return projectRoot;
  const exists = io.exists || fs.existsSync,
    stat = io.stat || fs.statSync;
  const map =
    io.map ||
    ((drive, target) =>
      execFileSync('subst.exe', [drive, target], { windowsHide: true }));
  const original = stat(projectRoot);
  const drives = 'RSTUVWXYZ'.split('').map((letter) => `${letter}:`);
  for (const drive of drives) {
    if (!exists(`${drive}\\`)) continue;
    try {
      const candidate = stat(`${drive}\\`);
      if (candidate.dev === original.dev && candidate.ino === original.ino)
        return `${drive}\\`;
    } catch {
      /* Preserve drives we cannot inspect. */
    }
  }
  for (const drive of drives) {
    if (exists(`${drive}\\`)) continue;
    map(drive, projectRoot);
    return `${drive}\\`;
  }
  throw new Error('Android 빌드에 사용할 빈 드라이브 문자(R:~Z:)가 없습니다.');
}
module.exports = { buildRoot };
if (require.main === module) {
  try {
    const projectRoot = path.resolve(__dirname, '..');
    if (process.platform === 'win32') patchExpoRoot(projectRoot);
    const root = buildRoot(projectRoot);
    if (root !== projectRoot)
      console.log(
        `Windows Android build path: ${root} (original folder is preserved)`,
      );
    const cli = path.join(root, 'node_modules', 'expo', 'bin', 'cli');
    const child = spawn(
      process.execPath,
      [cli, 'run:android', ...process.argv.slice(2)],
      { cwd: root, stdio: 'inherit', windowsHide: true },
    );
    child.on('error', (error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
    child.on('exit', (code) => {
      process.exitCode = code === null ? 1 : code;
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
