import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { buildRoot } = require('../scripts/android-windows.cjs');
const { patchSource } = require('../scripts/fix-expo-drive-root.cjs');
test('ASCII and non-Windows paths need no mapping', () => {
  assert.equal(buildRoot('C:\\app', { platform: 'win32' }), 'C:\\app');
  assert.equal(buildRoot('/tmp/학원', { platform: 'linux' }), '/tmp/학원');
});
test('reuse only the drive that points to the same directory', () => {
  let maps = 0;
  const io = {
    platform: 'win32',
    exists: (p) => ['R:\\', 'S:\\'].includes(p),
    stat: (p) => ({ dev: 1, ino: p === 'R:\\' ? 99 : 10 }),
    map: () => maps++,
  };
  assert.equal(buildRoot('C:\\학원', io), 'S:\\');
  assert.equal(maps, 0);
});
test('occupied drives are never overwritten', () => {
  const calls = [];
  const io = {
    platform: 'win32',
    exists: (p) => p === 'R:\\',
    stat: (p) => ({ dev: 1, ino: p === 'R:\\' ? 99 : 10 }),
    map: (...args) => calls.push(args),
  };
  assert.equal(buildRoot('C:\\학원', io), 'S:\\');
  assert.deepEqual(calls, [['S:', 'C:\\학원']]);
});
test('unknown Expo patch formats fail safely and patch is idempotent', () => {
  assert.throws(() => patchSource('unrecognized'), /변경/);
  const patched = '// Academy Mate: inspect the drive root too.\nexisting';
  assert.equal(patchSource(patched), patched);
});
