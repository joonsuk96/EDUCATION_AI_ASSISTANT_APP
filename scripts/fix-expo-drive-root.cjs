const fs = require('node:fs');
const path = require('node:path');

// Expo 58's find-up loop omits a drive root. Android builds through subst
// legitimately have package.json at R:\, so include the root in that lookup.
function patchSource(source, variable = 'root') {
  if (source.includes('// Academy Mate: inspect the drive root too.')) return source;
  const original = `for(let dir = ${variable}; _path().default.dirname(dir) !== dir; dir = _path().default.dirname(dir)){
        const file = _path().default.resolve(dir, 'package.json');
        if (_fs().default.existsSync(file)) {
            return file;
        }
    }`;
  const replacement = `// Academy Mate: inspect the drive root too.
    for(let dir = ${variable}; ; dir = _path().default.dirname(dir)){
        const file = _path().default.resolve(dir, 'package.json');
        if (_fs().default.existsSync(file)) {
            return file;
        }
        if (_path().default.dirname(dir) === dir) break;
    }`;
  if (!source.includes(original)) throw new Error('Expo autolinking 코드가 변경됐습니다. Windows 드라이브 루트 호환 패치를 검토해 주세요.');
  return source.replace(original, replacement);
}
function patchExpoRoot(projectRoot) {
  const packageFile = require.resolve('expo-modules-autolinking/package.json', { paths: [projectRoot] });
  for (const [relative, variable] of [['build/commands/autolinkingOptions.js', 'root'], ['build/exports.js', 'cwd']]) {
    const file = path.join(path.dirname(packageFile), relative);
    const source = fs.readFileSync(file, 'utf8'), patched = patchSource(source, variable);
    if (source !== patched) fs.writeFileSync(file, patched);
  }
}
module.exports = { patchSource, patchExpoRoot };
if (require.main === module && process.platform === 'win32') patchExpoRoot(path.resolve(__dirname, '..'));
