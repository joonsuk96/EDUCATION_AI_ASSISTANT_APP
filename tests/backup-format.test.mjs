import test from 'node:test';
import assert from 'node:assert/strict';
import {
  encodeBackup,
  readBackup,
  restoreBackupPhotos,
} from '../src/domain/backup-format.ts';
import { emptyState, examPhotos } from '../src/domain/model.ts';
const now = '2026-11-20T01:00:00.000Z';
const jpeg = '/9j/' + 'A'.repeat(40),
  second = '/9j/' + 'B'.repeat(40);
function fixture(multiple = true) {
  const state = emptyState();
  state.students.push({
    id: 's1',
    name: '가상학생',
    notes: '',
    createdAt: now,
  });
  state.exams.push({
    id: 'e1',
    studentId: 's1',
    bookId: null,
    photoUri: 'file:///first.jpg',
    ...(multiple
      ? { photoUris: ['file:///first.jpg', 'file:///second.jpg'] }
      : {}),
    capturedAt: now,
    attempts: [
      {
        id: 'a1',
        createdAt: now,
        source: 'ai',
        grade: {
          studentName: '',
          bookTitle: '',
          bookEdition: '',
          scope: '',
          issue: '',
          items: [
            {
              number: '1',
              question: '뜻',
              answer: 'word',
              verdict: 'correct',
              reason: '',
            },
          ],
        },
      },
    ],
    finalAttemptId: 'a1',
  });
  return state;
}
test('all pages survive v2 export, import and restore in their original order', async () => {
  const backup = readBackup(encodeBackup(fixture(), { e1: [jpeg, second] }));
  assert.equal(backup.version, 2);
  assert.deepEqual(backup.photos.e1, [jpeg, second]);
  let serial = 0;
  const written = [];
  const restored = await restoreBackupPhotos(
    backup,
    async (data) => {
      written.push(data);
      return `file:///restored-${++serial}.jpg`;
    },
    () => {},
  );
  assert.deepEqual(written, [jpeg, second]);
  assert.deepEqual(examPhotos(restored.state.exams[0]), [
    'file:///restored-1.jpg',
    'file:///restored-2.jpg',
  ]);
  assert.equal(restored.state.exams[0].studentId, 's1');
});
test('legacy single-photo v1 backup is still readable', () => {
  const state = fixture(false);
  state.exams[0].photoUri = '';
  const backup = readBackup(
    JSON.stringify({
      format: 'academy-mate-backup',
      version: 1,
      createdAt: now,
      data: state,
      photos: { e1: jpeg },
    }),
  );
  assert.deepEqual(backup.photos.e1, [jpeg]);
  assert.equal(examPhotos(backup.data.exams[0]).length, 1);
});
test('missing back side is rejected and failed restore cleans only newly written images', async () => {
  const bad = JSON.parse(encodeBackup(fixture(), { e1: [jpeg] }));
  assert.throws(() => readBackup(JSON.stringify(bad)), /사진/);
  const backup = readBackup(encodeBackup(fixture(), { e1: [jpeg, second] }));
  const removed = [];
  let calls = 0;
  await assert.rejects(
    () =>
      restoreBackupPhotos(
        backup,
        async () => {
          if (++calls === 2) throw new Error('disk full');
          return 'file:///new-first.jpg';
        },
        (uri) => removed.push(uri),
      ),
    /disk full/,
  );
  assert.deepEqual(removed, ['file:///new-first.jpg']);
});
