import { MAX_EXAM_PHOTOS } from './grading-limits.ts';
export type ProgressNode = {
  id: string;
  label: string;
  children: ProgressNode[];
};
export type Student = {
  id: string;
  name: string;
  notes: string;
  createdAt: string;
};
export type Book = {
  id: string;
  studentId: string;
  title: string;
  edition: string;
  notes: string;
  nodes: ProgressNode[];
  checked: Record<string, string>;
};
export type Verdict = 'correct' | 'incorrect' | 'unreadable' | 'uncertain';
export type GradeItem = {
  number: string;
  question: string;
  answer: string;
  verdict: Verdict;
  reason: string;
};
export type Grade = {
  studentName: string;
  bookTitle: string;
  bookEdition: string;
  scope: string;
  issue: string;
  items: GradeItem[];
};
export type Attempt = {
  id: string;
  createdAt: string;
  source: 'ai' | 'teacher';
  grade: Grade;
};
export type Exam = {
  id: string;
  studentId: string | null;
  bookId: string | null;
  bookLabel?: string;
  identityNotice?: string;
  capturedAt: string;
  photoUri: string;
  photoUris?: string[];
  attempts: Attempt[];
  finalAttemptId: string;
};
export type Product = {
  id: string;
  name: string;
  cost: number;
  stock: number;
  archived: boolean;
};
export type Entry = {
  id: string;
  studentId: string;
  amount: number;
  reason: string;
  createdAt: string;
  examId?: string;
  orderId?: string;
  reverses?: string;
};
export type Order = {
  id: string;
  studentId: string;
  productId: string;
  productName: string;
  cost: number;
  createdAt: string;
  cancelled: boolean;
};
export type State = {
  version: 1;
  students: Student[];
  books: Book[];
  exams: Exam[];
  products: Product[];
  ledger: Entry[];
  orders: Order[];
};
export const emptyState = (): State => ({
  version: 1,
  students: [],
  books: [],
  exams: [],
  products: [],
  ledger: [],
  orders: [],
});
export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
export function text(value: unknown, max = 200): value is string {
  return typeof value === 'string' && value.length <= max;
}
export function leafNodes(nodes: ProgressNode[]): ProgressNode[] {
  return nodes.flatMap((n) =>
    n.children.length ? leafNodes(n.children) : [n],
  );
}
export function allNodeIds(nodes: ProgressNode[]): string[] {
  return nodes.flatMap((n) => [n.id, ...allNodeIds(n.children)]);
}
export type OutlineLevel = { label: string; count: number };
export function outlineSize(levels: OutlineLevel[]): {
  leaves: number;
  nodes: number;
} {
  assert(
    levels.length > 0 && levels.length <= 5,
    '단계는 1~5개까지 만들 수 있어요.',
  );
  let leaves = 1,
    nodes = 0;
  for (const level of levels) {
    assert(
      level.label.trim() &&
        level.label.length <= 40 &&
        Number.isInteger(level.count) &&
        level.count >= 1 &&
        level.count <= 100,
      '항목 이름과 개수(1~100)를 입력해 주세요.',
    );
    leaves *= level.count;
    nodes += leaves;
  }
  assert(
    leaves <= 1000 && nodes <= 5000,
    '체크 칸은 최대 1,000개예요. 교재를 나누어 등록해 주세요.',
  );
  return { leaves, nodes };
}
export function buildOutline(
  levels: OutlineLevel[],
  makeId: () => string,
): ProgressNode[] {
  outlineSize(levels);
  const build = (depth: number): ProgressNode[] =>
    Array.from({ length: levels[depth].count }, (_, i) => ({
      id: makeId(),
      label: `${levels[depth].label.trim()} ${i + 1}`,
      children: depth + 1 < levels.length ? build(depth + 1) : [],
    }));
  return build(0);
}
export function mapNode(
  nodes: ProgressNode[],
  id: string,
  update: (node: ProgressNode) => ProgressNode,
): ProgressNode[] {
  return nodes.map((n) =>
    n.id === id
      ? update(n)
      : { ...n, children: mapNode(n.children, id, update) },
  );
}
export function deleteNode(nodes: ProgressNode[], id: string): ProgressNode[] {
  return nodes
    .filter((n) => n.id !== id)
    .map((n) => ({ ...n, children: deleteNode(n.children, id) }));
}
export function moveNode(
  nodes: ProgressNode[],
  id: string,
  delta: number,
): ProgressNode[] {
  const index = nodes.findIndex((n) => n.id === id);
  if (index < 0)
    return nodes.map((n) => ({
      ...n,
      children: moveNode(n.children, id, delta),
    }));
  const next = [...nodes],
    target = index + delta;
  if (target >= 0 && target < next.length)
    [next[index], next[target]] = [next[target], next[index]];
  return next;
}
export function withOutline(book: Book, nodes: ProgressNode[]): Book {
  const leaves = new Set(leafNodes(nodes).map((n) => n.id));
  return {
    ...book,
    nodes,
    checked: Object.fromEntries(
      Object.entries(book.checked).filter(([id]) => leaves.has(id)),
    ),
  };
}
export function progressRows(
  nodes: ProgressNode[],
  path: string[] = [],
): { id: string; label: string; cells: ProgressNode[] }[] {
  const leaves = nodes.filter((n) => n.children.length === 0);
  const row = leaves.length
    ? [{ id: leaves[0].id, label: path.join(' / ') || '전체', cells: leaves }]
    : [];
  return [
    ...row,
    ...nodes
      .filter((n) => n.children.length)
      .flatMap((n) => progressRows(n.children, [...path, n.label])),
  ];
}
export function balance(s: State, studentId: string) {
  return s.ledger
    .filter((e) => e.studentId === studentId)
    .reduce((sum, e) => sum + e.amount, 0);
}
export function grant(s: State, entry: Entry): State {
  assert(
    s.students.some((x) => x.id === entry.studentId),
    '학생을 찾지 못했어요.',
  );
  if (s.ledger.some((x) => x.id === entry.id)) return s;
  assert(
    Number.isSafeInteger(entry.amount) &&
      entry.amount > 0 &&
      entry.amount <= 1000000,
    '지급 포인트는 1~1,000,000 사이 정수로 입력해 주세요.',
  );
  assert(entry.reason.trim(), '지급 사유를 입력해 주세요.');
  if (entry.examId) {
    const exam = s.exams.find((x) => x.id === entry.examId);
    assert(
      exam && exam.studentId === entry.studentId,
      '시험과 학생이 일치하지 않아요.',
    );
    assert(
      !s.ledger.some(
        (x) =>
          x.examId === entry.examId &&
          !x.reverses &&
          !s.ledger.some((r) => r.reverses === x.id),
      ),
      '이 시험에는 이미 포인트를 지급했어요.',
    );
  }
  return { ...s, ledger: [entry, ...s.ledger] };
}
export function reverseGrant(
  s: State,
  entryId: string,
  id: string,
  now: string,
): State {
  const entry = s.ledger.find((x) => x.id === entryId);
  assert(
    entry && entry.amount > 0 && !entry.reverses && !entry.orderId,
    '이 지급 내역은 취소할 수 없어요.',
  );
  assert(
    !s.ledger.some((x) => x.reverses === entryId),
    '이미 취소한 지급이에요.',
  );
  assert(
    balance(s, entry.studentId) >= entry.amount,
    '이미 사용한 포인트가 있어 지급을 취소할 수 없어요.',
  );
  return {
    ...s,
    ledger: [
      {
        id,
        studentId: entry.studentId,
        amount: -entry.amount,
        reason: `지급 취소: ${entry.reason}`,
        createdAt: now,
        reverses: entryId,
      },
      ...s.ledger,
    ],
  };
}
export function redeem(
  s: State,
  studentId: string,
  productId: string,
  id: string,
  now: string,
): State {
  if (s.orders.some((x) => x.id === id)) return s;
  assert(
    s.students.some((x) => x.id === studentId),
    '학생을 선택해 주세요.',
  );
  const p = s.products.find((x) => x.id === productId && !x.archived);
  assert(p && p.stock > 0, '상품 재고가 없어요.');
  assert(balance(s, studentId) >= p.cost, '포인트가 부족해요.');
  const order: Order = {
    id,
    studentId,
    productId,
    productName: p.name,
    cost: p.cost,
    createdAt: now,
    cancelled: false,
  };
  return {
    ...s,
    products: s.products.map((x) =>
      x.id === productId ? { ...x, stock: x.stock - 1 } : x,
    ),
    orders: [order, ...s.orders],
    ledger: [
      {
        id: `spend-${id}`,
        studentId,
        amount: -p.cost,
        reason: `상품 교환: ${p.name}`,
        createdAt: now,
        orderId: id,
      },
      ...s.ledger,
    ],
  };
}
export function cancelOrder(s: State, orderId: string, now: string): State {
  const o = s.orders.find((x) => x.id === orderId);
  assert(o, '교환 내역이 없어요.');
  if (o.cancelled) return s;
  return {
    ...s,
    orders: s.orders.map((x) =>
      x.id === orderId ? { ...x, cancelled: true } : x,
    ),
    products: s.products.map((x) =>
      x.id === o.productId ? { ...x, stock: x.stock + 1 } : x,
    ),
    ledger: [
      {
        id: `refund-${orderId}`,
        studentId: o.studentId,
        amount: o.cost,
        reason: `교환 취소: ${o.productName}`,
        createdAt: now,
        orderId,
        reverses: `spend-${orderId}`,
      },
      ...s.ledger,
    ],
  };
}
export function removeStudent(s: State, id: string): State {
  return {
    ...s,
    students: s.students.filter((x) => x.id !== id),
    books: s.books.filter((x) => x.studentId !== id),
    exams: s.exams.filter((x) => x.studentId !== id),
    ledger: s.ledger.filter((x) => x.studentId !== id),
    orders: s.orders.filter((x) => x.studentId !== id),
  };
}
export function parseGrade(raw: unknown): Grade {
  assert(raw && typeof raw === 'object', '채점 결과 형식이 올바르지 않아요.');
  const g = raw as Grade;
  assert(
    [g.studentName, g.bookTitle, g.bookEdition, g.scope, g.issue].every((x) =>
      text(x, 1500),
    ),
    '채점 정보가 올바르지 않아요.',
  );
  assert(
    Array.isArray(g.items) &&
      g.items.length <= 200 &&
      (g.items.length > 0 || g.issue.trim()),
    '읽을 수 있는 문항이 없어요. 시험지 전체가 보이게 다시 촬영해 주세요.',
  );
  const seen = new Set<string>();
  for (const i of g.items) {
    assert(
      i &&
        text(i.number, 30) &&
        i.number.trim() &&
        text(i.question, 1500) &&
        text(i.answer, 1500) &&
        text(i.reason, 1500) &&
        ['correct', 'incorrect', 'unreadable', 'uncertain'].includes(i.verdict),
      '문항별 채점 형식이 올바르지 않아요.',
    );
    assert(
      !seen.has(i.number.trim()),
      '문항 번호가 중복되어 있어요. 다시 촬영해 주세요.',
    );
    seen.add(i.number.trim());
    assert(
      i.verdict === 'correct' || i.reason.trim(),
      '오답·판독 불가 문항의 사유가 없어요. 다시 채점해 주세요.',
    );
  }
  return g;
}
export function examPhotos(
  exam: Pick<Exam, 'photoUri' | 'photoUris'>,
): string[] {
  return exam.photoUris?.length ? exam.photoUris : [exam.photoUri];
}
export function gradeScore(g: Grade) {
  const correct = g.items.filter((x) => x.verdict === 'correct').length;
  return {
    correct,
    total: g.items.length,
    label: `${correct}/${g.items.length}`,
  };
}
export function questionLabel(number: string) {
  const page = /^(\d+)쪽-(.+)$/.exec(number);
  return page ? `${page[1]}쪽 ${page[2]}번` : `${number}번`;
}
export function speechSummary(g: Grade): string {
  if (!g.items.length)
    return `채점하지 못했습니다. ${g.issue || '시험지를 다시 촬영해 주세요.'}`;
  const score = gradeScore(g);
  const wrong = g.items.filter((x) => x.verdict === 'incorrect');
  const unreadable = g.items.filter((x) => x.verdict === 'unreadable');
  const uncertain = g.items.filter((x) => x.verdict === 'uncertain');
  const numbers = (items: GradeItem[]) =>
    items.map((x) => questionLabel(x.number)).join(', ');
  if (score.correct === score.total && !g.issue)
    return `총 ${score.total}문제 모두 맞았습니다.`;
  const parts = [`총 ${score.total}문제 중 ${score.correct}문제를 맞았습니다.`];
  const notCorrect = wrong.length + unreadable.length + uncertain.length;
  if (notCorrect)
    parts.push(`정답으로 처리하지 못한 문항은 ${notCorrect}개입니다.`);
  if (wrong.length) parts.push(`${numbers(wrong)}이 틀렸습니다.`);
  if (unreadable.length)
    parts.push(`${numbers(unreadable)}은 글씨를 알아보기 어렵습니다.`);
  if (uncertain.length)
    parts.push(`${numbers(uncertain)}은 추가 확인이 필요합니다.`);
  if (g.issue) parts.push(`주의 사항입니다. ${g.issue}`);
  return parts.join(' ');
}
export function finalGrade(exam: Exam) {
  const attempt = exam.attempts.find((x) => x.id === exam.finalAttemptId);
  assert(attempt, '최종 채점 기록이 없어요.');
  return attempt.grade;
}
const normalize = (s: string) =>
  s.normalize('NFKC').replace(/\s/g, '').toLocaleLowerCase();
export function matchIdentity(
  s: State,
  g: Grade,
  contextStudent?: string,
  contextBook?: string,
): { studentId: string | null; bookId: string | null; warning: string } {
  const candidates = g.studentName.trim()
    ? s.students.filter((x) => normalize(x.name) === normalize(g.studentName))
    : [];
  let studentId: string | null =
    candidates.length === 1 ? candidates[0].id : null;
  let warning = '';
  if (contextStudent && s.students.some((x) => x.id === contextStudent)) {
    if (
      !g.studentName.trim() ||
      candidates.some((x) => x.id === contextStudent)
    )
      studentId = contextStudent;
    else {
      studentId = null;
      warning = '선택한 학생과 사진의 이름이 달라요. 학생을 확인해 주세요.';
    }
  }
  if (!studentId && !warning)
    warning =
      candidates.length > 1
        ? '같은 이름의 학생이 있어요. 학생을 선택해 주세요.'
        : '학생 이름을 연결하지 못했어요. 학생을 선택해 주세요.';
  const books = s.books.filter((x) => x.studentId === studentId);
  const bookMatches = g.bookTitle.trim()
    ? books.filter(
        (x) =>
          normalize(x.title) === normalize(g.bookTitle) &&
          (!g.bookEdition.trim() ||
            normalize(x.edition) === normalize(g.bookEdition)),
      )
    : [];
  let bookId: string | null =
    bookMatches.length === 1 ? bookMatches[0].id : null;
  if (contextBook && books.some((x) => x.id === contextBook)) {
    if (!g.bookTitle.trim() || bookMatches.some((x) => x.id === contextBook))
      bookId = contextBook;
    else
      warning = [
        warning,
        '선택한 교재와 사진의 교재가 달라요. 교재를 확인해 주세요.',
      ]
        .filter(Boolean)
        .join(' ');
  }
  return { studentId, bookId, warning };
}
function validId(x: unknown): x is string {
  return (
    typeof x === 'string' &&
    /^[a-zA-Z0-9_-]{1,120}$/.test(x) &&
    !['__proto__', 'prototype', 'constructor'].includes(x)
  );
}
function validDate(x: unknown): x is string {
  return typeof x === 'string' && Number.isFinite(Date.parse(x));
}
export function parseState(raw: unknown): State {
  assert(raw && typeof raw === 'object', '백업 형식을 확인해 주세요.');
  const s = raw as State;
  assert(
    s.version === 1 &&
      [s.students, s.books, s.exams, s.products, s.ledger, s.orders].every(
        Array.isArray,
      ),
    '지원하지 않는 데이터 형식이에요.',
  );
  const collections = [
    s.students,
    s.books,
    s.exams,
    s.products,
    s.ledger,
    s.orders,
  ];
  for (const rows of collections) {
    assert(
      rows.length <= 100000 &&
        rows.every((x) => x && validId(x.id)) &&
        new Set(rows.map((x) => x.id)).size === rows.length,
      '중복되거나 잘못된 데이터 ID가 있어요.',
    );
  }
  const students = new Set(s.students.map((x) => x.id)),
    products = new Set(s.products.map((x) => x.id));
  for (const x of s.students)
    assert(
      text(x.name, 100) &&
        x.name.trim() &&
        text(x.notes, 5000) &&
        validDate(x.createdAt),
      '학생 데이터가 올바르지 않아요.',
    );
  for (const b of s.books) {
    assert(
      students.has(b.studentId) &&
        text(b.title, 200) &&
        b.title.trim() &&
        text(b.edition, 200) &&
        text(b.notes, 5000) &&
        b.checked &&
        typeof b.checked === 'object' &&
        !Array.isArray(b.checked),
      '교재 데이터가 올바르지 않아요.',
    );
    const ids = new Set<string>();
    let count = 0;
    const walk = (nodes: ProgressNode[], depth: number) => {
      assert(Array.isArray(nodes) && depth <= 12, '교재 단계가 너무 깊어요.');
      for (const n of nodes) {
        assert(
          n &&
            validId(n.id) &&
            !ids.has(n.id) &&
            text(n.label, 100) &&
            n.label.trim() &&
            ++count <= 5000,
          '진도 항목 형식이 올바르지 않아요.',
        );
        ids.add(n.id);
        walk(n.children, depth + 1);
      }
    };
    walk(b.nodes, 0);
    const leaves = new Set(leafNodes(b.nodes).map((x) => x.id));
    assert(
      Object.entries(b.checked).every(
        ([id, date]) => leaves.has(id) && validDate(date),
      ),
      '체크 기록이 올바르지 않아요.',
    );
  }
  const books = new Map(s.books.map((x) => [x.id, x]));
  for (const x of s.exams) {
    assert(
      (x.bookLabel === undefined || text(x.bookLabel, 500)) &&
        (x.identityNotice === undefined || text(x.identityNotice, 1500)),
      '시험 연결 정보가 올바르지 않아요.',
    );
    assert(
      (x.studentId === null || students.has(x.studentId)) &&
        (x.bookId === null || books.get(x.bookId)?.studentId === x.studentId) &&
        validDate(x.capturedAt) &&
        text(
          x.photoUri,
          x.photoUri?.startsWith('data:image/jpeg;base64,') ? 9000000 : 3000,
        ) &&
        Array.isArray(x.attempts) &&
        x.attempts.length > 0 &&
        x.attempts.length <= 1000,
      '시험 데이터가 올바르지 않아요.',
    );
    assert(
      x.photoUris === undefined ||
        (Array.isArray(x.photoUris) &&
          x.photoUris.length >= 1 &&
          x.photoUris.length <= MAX_EXAM_PHOTOS &&
          x.photoUris[0] === x.photoUri &&
          x.photoUris.every((uri) =>
            text(
              uri,
              uri?.startsWith('data:image/jpeg;base64,') ? 9000000 : 3000,
            ),
          )),
      '시험지 사진 목록이 올바르지 않아요.',
    );
    assert(
      new Set(x.attempts.map((a) => a.id)).size === x.attempts.length &&
        x.attempts.some((a) => a.id === x.finalAttemptId),
      '채점 이력이 올바르지 않아요.',
    );
    for (const a of x.attempts) {
      assert(
        validId(a.id) &&
          validDate(a.createdAt) &&
          ['ai', 'teacher'].includes(a.source),
        '채점 이력이 올바르지 않아요.',
      );
      parseGrade(a.grade);
    }
  }
  for (const p of s.products)
    assert(
      text(p.name, 200) &&
        p.name.trim() &&
        Number.isSafeInteger(p.cost) &&
        p.cost > 0 &&
        Number.isSafeInteger(p.stock) &&
        p.stock >= 0 &&
        typeof p.archived === 'boolean',
      '상품 데이터가 올바르지 않아요.',
    );
  const exams = new Map(s.exams.map((x) => [x.id, x]));
  const orders = new Map(s.orders.map((x) => [x.id, x]));
  for (const e of s.ledger)
    assert(
      students.has(e.studentId) &&
        Number.isSafeInteger(e.amount) &&
        e.amount !== 0 &&
        text(e.reason, 1000) &&
        e.reason.trim() &&
        validDate(e.createdAt) &&
        (!e.examId || exams.get(e.examId)?.studentId === e.studentId) &&
        (!e.orderId || orders.get(e.orderId)?.studentId === e.studentId) &&
        (!e.reverses ||
          s.ledger.some(
            (x) =>
              x.id === e.reverses &&
              x.studentId === e.studentId &&
              x.amount === -e.amount,
          )),
      '포인트 내역이 올바르지 않아요.',
    );
  for (const o of s.orders) {
    assert(
      students.has(o.studentId) &&
        products.has(o.productId) &&
        text(o.productName, 200) &&
        Number.isSafeInteger(o.cost) &&
        o.cost > 0 &&
        validDate(o.createdAt) &&
        typeof o.cancelled === 'boolean',
      '교환 내역이 올바르지 않아요.',
    );
    assert(
      s.ledger.some(
        (e) =>
          e.id === `spend-${o.id}` &&
          e.orderId === o.id &&
          e.amount === -o.cost,
      ) &&
        (!o.cancelled ||
          s.ledger.some(
            (e) =>
              e.id === `refund-${o.id}` &&
              e.orderId === o.id &&
              e.amount === o.cost,
          )),
      '교환 포인트 내역이 일치하지 않아요.',
    );
  }
  assert(
    new Set(s.ledger.filter((x) => x.reverses).map((x) => x.reverses)).size ===
      s.ledger.filter((x) => x.reverses).length,
    '중복 취소 내역이 있어요.',
  );
  for (const x of s.students)
    assert(
      Number.isSafeInteger(balance(s, x.id)) && balance(s, x.id) >= 0,
      '학생 포인트 잔액이 올바르지 않아요.',
    );
  return s;
}
