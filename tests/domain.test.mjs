import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyState,
  buildOutline,
  outlineSize,
  leafNodes,
  mapNode,
  moveNode,
  deleteNode,
  withOutline,
  progressRows,
  balance,
  grant,
  reverseGrant,
  redeem,
  cancelOrder,
  parseState,
  parseGrade,
  speechSummary,
  gradeScore,
  examPhotos,
  matchIdentity,
  removeStudent,
} from '../src/domain/model.ts';
const now = '2026-11-19T14:00:00.000Z';
const student = (id, name = '테스트학생') => ({
  id,
  name,
  notes: '',
  createdAt: now,
});
const fixture = () => ({
  ...emptyState(),
  students: [student('s1')],
  products: [
    { id: 'p1', name: '테스트 상품', cost: 60, stock: 1, archived: false },
  ],
});
const award = (amount = 100, id = 'g1') => ({
  id,
  studentId: 's1',
  amount,
  reason: '테스트 지급',
  createdAt: now,
});
const grade = (items = []) => ({
  studentName: '',
  bookTitle: '',
  bookEdition: '',
  scope: '',
  issue: '',
  items,
});
const item = (number, verdict, reason = '') => ({
  number,
  verdict,
  question: '테스트 문제',
  answer: '테스트 답안',
  reason,
});
test('first launch is completely empty', () => {
  assert.deepEqual(parseState(emptyState()), emptyState());
});
test('arbitrary three-level outline produces rows and independent stable leaves', () => {
  let n = 0;
  const nodes = buildOutline(
    [
      { label: 'Week', count: 2 },
      { label: 'Lesson', count: 3 },
      { label: '숙제', count: 2 },
    ],
    () => `n${++n}`,
  );
  assert.equal(leafNodes(nodes).length, 12);
  assert.equal(progressRows(nodes).length, 6);
  assert.equal(new Set(leafNodes(nodes).map((x) => x.id)).size, 12);
  assert.match(progressRows(nodes)[0].label, /Week 1 \/ Lesson 1/);
});
test('outline rejects runaway counts and non-integer sizes', () => {
  assert.throws(() =>
    buildOutline(
      [
        { label: 'A', count: 100 },
        { label: 'B', count: 100 },
      ],
      () => 'id',
    ),
  );
  assert.throws(() => buildOutline([{ label: 'A', count: 1.2 }], () => 'id'));
});
test('rename and reorder preserve checks; deletion only removes affected checks', () => {
  const nodes = [
    { id: 'n1', label: 'A', children: [] },
    { id: 'n2', label: 'B', children: [] },
  ];
  const book = {
    id: 'b1',
    studentId: 's1',
    title: '테스트 책',
    edition: '',
    notes: '',
    nodes,
    checked: { n1: now, n2: now },
  };
  const renamed = withOutline(
    book,
    moveNode(
      mapNode(nodes, 'n1', (n) => ({ ...n, label: '새 이름' })),
      'n1',
      1,
    ),
  );
  assert.equal(renamed.nodes[1].label, '새 이름');
  assert.deepEqual(renamed.checked, book.checked);
  assert.deepEqual(
    withOutline(renamed, deleteNode(renamed.nodes, 'n1')).checked,
    { n2: now },
  );
});
test('converting a checked leaf to a parent clears only the parent check', () => {
  const book = {
    nodes: [{ id: 'n1', label: 'A', children: [] }],
    checked: { n1: now },
  };
  const next = withOutline(
    book,
    mapNode(book.nodes, 'n1', (n) => ({
      ...n,
      children: [{ id: 'n2', label: 'B', children: [] }],
    })),
  );
  assert.deepEqual(next.checked, {});
});
test('redemption debits points and inventory atomically and retry is idempotent', () => {
  const start = grant(fixture(), award());
  const next = redeem(start, 's1', 'p1', 'o1', now);
  assert.equal(balance(next, 's1'), 40);
  assert.equal(next.products[0].stock, 0);
  assert.equal(next.orders.length, 1);
  assert.deepEqual(redeem(next, 's1', 'p1', 'o1', now), next);
  assert.deepEqual(parseState(next), next);
});
test('insufficient funds or stock cannot mutate state', () => {
  const start = fixture(),
    snapshot = structuredClone(start);
  assert.throws(() => redeem(start, 's1', 'p1', 'o1', now));
  assert.deepEqual(start, snapshot);
  const stockedOut = {
    ...grant(start, award()),
    products: [{ ...start.products[0], stock: 0 }],
  };
  assert.throws(() => redeem(stockedOut, 's1', 'p1', 'o2', now));
});
test('order cancellation restores points and stock only once and preserves history', () => {
  const used = redeem(grant(fixture(), award()), 's1', 'p1', 'o1', now);
  const next = cancelOrder(used, 'o1', now);
  assert.equal(balance(next, 's1'), 100);
  assert.equal(next.products[0].stock, 1);
  assert.equal(next.ledger.length, 3);
  assert.deepEqual(cancelOrder(next, 'o1', now), next);
  parseState(next);
});
test('grant reversal protects spent points and never deletes its audit trail', () => {
  const start = grant(fixture(), award());
  const reverted = reverseGrant(start, 'g1', 'r1', now);
  assert.equal(balance(reverted, 's1'), 0);
  assert.equal(reverted.ledger.length, 2);
  assert.throws(() => reverseGrant(reverted, 'g1', 'r2', now));
  const used = redeem(start, 's1', 'p1', 'o1', now);
  assert.throws(() => reverseGrant(used, 'g1', 'r1', now));
});
test('one exam cannot reward twice across retries', () => {
  const g = grade([item('1', 'correct')]);
  const exam = {
    id: 'e1',
    studentId: 's1',
    bookId: null,
    capturedAt: now,
    photoUri: '',
    attempts: [{ id: 'a1', createdAt: now, source: 'ai', grade: g }],
    finalAttemptId: 'a1',
  };
  const start = { ...fixture(), exams: [exam] };
  const next = grant(start, { ...award(), examId: 'e1' });
  assert.throws(() => grant(next, { ...award(50, 'g2'), examId: 'e1' }));
  parseState(next);
});
test('identity matching refuses duplicates and context conflicts', () => {
  const s = {
    ...fixture(),
    students: [student('s1', '같은이름'), student('s2', '같은이름')],
  };
  assert.equal(
    matchIdentity(s, { ...grade(), studentName: '같은이름' }).studentId,
    null,
  );
  assert.equal(
    matchIdentity(s, { ...grade(), studentName: '같은이름' }, 's2').studentId,
    's2',
  );
  assert.equal(
    matchIdentity(s, { ...grade(), studentName: '다른이름' }, 's1').studentId,
    null,
  );
});
test('edition matching never picks among ambiguous books', () => {
  const s = {
    ...fixture(),
    books: ['1판', '2판'].map((edition, i) => ({
      id: `b${i}`,
      studentId: 's1',
      title: '테스트 책',
      edition,
      notes: '',
      nodes: [],
      checked: {},
    })),
  };
  assert.equal(
    matchIdentity(s, {
      ...grade(),
      studentName: '테스트학생',
      bookTitle: '테스트 책',
    }).bookId,
    null,
  );
  assert.equal(
    matchIdentity(s, {
      ...grade(),
      studentName: '테스트학생',
      bookTitle: '테스트 책',
      bookEdition: '2판',
    }).bookId,
    'b1',
  );
});
test('speech distinguishes wrong, illegible and uncertain without speaking answers', () => {
  const g = parseGrade(
    grade([
      item('1', 'correct'),
      item('2', 'incorrect', '철자가 다릅니다.'),
      item('3', 'unreadable', '글씨 판독 불가'),
    ]),
  );
  const spoken = speechSummary(g);
  assert.match(spoken, /2개/);
  assert.match(spoken, /2번이 틀렸습니다/);
  assert.match(spoken, /3번은 글씨를 알아보기 어렵습니다/);
  assert.ok(!spoken.includes('테스트 답안'));
  assert.equal(
    speechSummary(grade([item('1', 'correct')])),
    '총 1문제 모두 맞았습니다.',
  );
});
test('cropped or ambiguous page can never announce all correct', () => {
  const g = {
    ...grade([item('1', 'correct')]),
    issue: '사진 아래가 잘렸습니다.',
  };
  assert.doesNotMatch(speechSummary(g), /모두 맞았습니다/);
  assert.match(speechSummary(g), /잘렸습니다/);
});
test('grade validator rejects duplicate item numbers and unexplained failures', () => {
  assert.throws(() =>
    parseGrade(grade([item('1', 'correct'), item('1', 'correct')])),
  );
  assert.throws(() => parseGrade(grade([item('1', 'unreadable')])));
  assert.throws(() => parseGrade(grade()));
});
test('corrupt backups reject dangling students and invalid balances', () => {
  const s = grant(fixture(), award());
  assert.throws(() => parseState({ ...s, students: [] }));
  assert.throws(() =>
    parseState({ ...s, ledger: [{ ...award(), amount: -10 }] }),
  );
  assert.throws(() => parseState({ ...s, version: 2 }));
});
test('student deletion removes point and redemption history without changing others or stock', () => {
  let s = fixture();
  s.students.push(student('s2', '다른 가상학생'));
  s = grant(s, award(100));
  s = grant(s, { ...award(50, 'g2'), studentId: 's2' });
  s = redeem(s, 's1', 'p1', 'o1', now);
  s.books.push({
    id: 'b1',
    studentId: 's1',
    title: '테스트 책',
    edition: '',
    notes: '',
    nodes: [],
    checked: {},
  });
  const stock = s.products[0].stock;
  const removed = parseState(removeStudent(s, 's1'));
  assert.equal(removed.students.length, 1);
  assert.equal(removed.students[0].id, 's2');
  assert.equal(removed.books.length, 0);
  assert.equal(removed.orders.length, 0);
  assert.equal(removed.ledger.length, 1);
  assert.equal(balance(removed, 's2'), 50);
  assert.equal(removed.products[0].stock, stock);
});

test('outline preview matches generated cells and validates before allocating IDs', () => {
  let calls = 0;
  const levels = [
    { label: 'Unit', count: 10 },
    { label: 'Day', count: 5 },
  ];
  assert.deepEqual(outlineSize(levels), { leaves: 50, nodes: 60 });
  const nodes = buildOutline(levels, () => `batch-${++calls}`);
  assert.equal(calls, 60);
  assert.equal(leafNodes(nodes).length, 50);
  assert.equal(progressRows(nodes).length, 10);
  for (const count of [0, -1, 1.5, 101, Infinity, NaN]) {
    assert.throws(
      () =>
        buildOutline([{ label: 'Day', count }], () => {
          throw new Error('must not allocate');
        }),
      /항목 이름/,
    );
  }
  assert.throws(
    () =>
      buildOutline(
        [
          { label: 'Unit', count: 100 },
          { label: 'Day', count: 100 },
        ],
        () => {
          throw new Error('must not allocate');
        },
      ),
    /1,000/,
  );
});

test('maximum generated outline persists with unique batch IDs and independent checks', () => {
  const levels = [
    { label: 'Unit', count: 100 },
    { label: 'Day', count: 10 },
  ];
  let serial = 0;
  const nodes = buildOutline(levels, () => `uuid-batch-${++serial}`);
  const leaves = leafNodes(nodes);
  const state = fixture();
  state.books.push({
    id: 'b1',
    studentId: 's1',
    title: '테스트 교재',
    edition: '',
    notes: '',
    nodes,
    checked: { [leaves[0].id]: now },
  });
  const restored = parseState(JSON.parse(JSON.stringify(state)));
  assert.equal(outlineSize(levels).nodes, 1100);
  assert.equal(leafNodes(restored.books[0].nodes).length, 1000);
  assert.equal(Object.keys(restored.books[0].checked).length, 1);
  assert.equal(new Set(leaves.map((n) => n.id)).size, 1000);
});

test('20-question result reports 18/20 and speaks page-specific wrong and unreadable reasons', () => {
  const items = Array.from({ length: 20 }, (_, i) =>
    item(
      `${i < 10 ? 1 : 2}쪽-${(i % 10) + 1}`,
      i === 17 ? 'incorrect' : i === 18 ? 'unreadable' : 'correct',
      i === 17 ? '철자 오류' : i === 18 ? '판독 불가' : '',
    ),
  );
  const g = parseGrade(grade(items));
  assert.equal(gradeScore(g).label, '18/20');
  const spoken = speechSummary(g);
  assert.match(spoken, /20문제 중 18문제/);
  assert.match(spoken, /2쪽 8번이 틀렸습니다/);
  assert.match(spoken, /2쪽 9번은 글씨/);
});
test('legacy single-photo and new multi-photo records validate without changing history', () => {
  const s = fixture();
  const attempt = {
    id: 'a1',
    createdAt: now,
    source: 'ai',
    grade: grade([item('1', 'correct')]),
  };
  const exam = {
    id: 'e1',
    studentId: 's1',
    bookId: null,
    photoUri: 'file:///one.jpg',
    capturedAt: now,
    attempts: [attempt],
    finalAttemptId: 'a1',
  };
  s.exams.push(exam);
  assert.deepEqual(examPhotos(parseState(s).exams[0]), ['file:///one.jpg']);
  const multi = { ...exam, photoUris: ['file:///one.jpg', 'file:///two.jpg'] };
  assert.deepEqual(
    examPhotos(parseState({ ...s, exams: [multi] }).exams[0]),
    multi.photoUris,
  );
  assert.throws(() =>
    parseState({
      ...s,
      exams: [{ ...multi, photoUris: ['file:///wrong.jpg'] }],
    }),
  );
  assert.throws(() =>
    parseState({
      ...s,
      exams: [{ ...multi, photoUris: Array(9).fill(exam.photoUri) }],
    }),
  );
  assert.equal(removeStudent({ ...s, exams: [multi] }, 's1').exams.length, 0);
});
