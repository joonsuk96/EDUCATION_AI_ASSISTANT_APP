import { useRef, useState } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { Btn, Field, Picker, Sheet, ui } from '@/components/ui';
import { useStore } from '@/data/context';
import { buildOutline, outlineSize, type ProgressNode } from '@/domain/model';

export function OutlineForm({
  onBuild,
  busy = false,
  disabled = false,
}: {
  onBuild: (nodes: ProgressNode[]) => Promise<void>;
  busy?: boolean;
  disabled?: boolean;
}) {
  const [levels, setLevels] = useState([
    { label: 'Unit', count: '1' },
    { label: 'Day', count: '1' },
  ]);
  const [saving, setSaving] = useState(false),
    [error, setError] = useState('');
  const lock = useRef(false);
  const parsed = levels.map((x) => ({
    label: x.label,
    count: Number(x.count),
  }));
  let preview = '',
    invalid = '';
  try {
    const size = outlineSize(parsed);
    preview = `${levels.map((x) => `${x.label.trim()} ${Number(x.count)}개`).join(' × ')} → 체크 ${size.leaves}칸`;
  } catch (e) {
    invalid = e instanceof Error ? e.message : '구성을 확인해 주세요.';
  }
  const pending = saving || busy;
  async function submit() {
    if (lock.current || busy || disabled) return;
    lock.current = true;
    setSaving(true);
    setError('');
    Keyboard.dismiss();
    try {
      // Paint feedback before generating the tree. One native UUID call per tree.
      await new Promise<void>((resolve) => setTimeout(resolve, 32));
      const namespace = randomUUID();
      let serial = 0;
      await onBuild(buildOutline(parsed, () => `${namespace}-${++serial}`));
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : '저장하지 못했어요. 다시 시도해 주세요.',
      );
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  return (
    <>
      <Text style={ui.label}>진도표 구성</Text>
      <Text style={ui.muted}>
        예: Unit 10개, 각 Unit 안에 Day 5개. 이름은 자유롭게 바꿀 수 있어요.
      </Text>
      {levels.map((level, i) => (
        <View key={i} style={{ gap: 8 }}>
          <View
            style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}
          >
            <View style={{ flex: 2 }}>
              <Field
                label={i ? '그 안의 항목' : '항목 이름'}
                value={level.label}
                editable={!pending}
                maxLength={40}
                onChangeText={(label) =>
                  setLevels((xs) =>
                    xs.map((x, j) => (j === i ? { ...x, label } : x)),
                  )
                }
              />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                label="개수"
                value={level.count}
                editable={!pending}
                keyboardType="number-pad"
                maxLength={3}
                onChangeText={(count) =>
                  setLevels((xs) =>
                    xs.map((x, j) => (j === i ? { ...x, count } : x)),
                  )
                }
              />
            </View>
            {levels.length > 1 && (
              <Btn
                title="삭제"
                small
                secondary
                disabled={pending}
                onPress={() => setLevels((xs) => xs.filter((_, j) => j !== i))}
              />
            )}
          </View>
        </View>
      ))}
      <Btn
        title="＋ 하위 항목 추가"
        secondary
        small
        disabled={pending || levels.length >= 5}
        onPress={() => setLevels((xs) => [...xs, { label: '', count: '1' }])}
      />
      <Text
        accessibilityLiveRegion="polite"
        style={invalid ? ui.error : ui.body}
      >
        {invalid || preview}
      </Text>
      {!!error && (
        <Text accessibilityRole="alert" style={ui.error}>
          {error}
        </Text>
      )}
      <Btn
        title={pending ? '진도표 저장 중…' : '진도표 만들기'}
        disabled={pending || disabled || !!invalid}
        onPress={() => void submit()}
      />
    </>
  );
}

export function BookSheet({
  studentId,
  onClose,
  onCreated,
}: {
  studentId: string;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const { state, commit } = useStore();
  const [title, setTitle] = useState(''),
    [edition, setEdition] = useState(''),
    [notes, setNotes] = useState('');
  const [extra, setExtra] = useState(false),
    [source, setSource] = useState<string | null>(null);
  const [saving, setSaving] = useState(false),
    [error, setError] = useState('');
  const lock = useRef(false);
  async function save(nodes: ProgressNode[]) {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    try {
      if (!title.trim()) throw new Error('교재 이름을 입력해 주세요.');
      const id = randomUUID();
      await commit((s) => ({
        ...s,
        books: [
          ...s.books,
          {
            id,
            studentId,
            title: title.trim(),
            edition: edition.trim(),
            notes: notes.trim(),
            nodes,
            checked: {},
          },
        ],
      }));
      onCreated(id);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  async function copyBook() {
    setError('');
    try {
      const book = state.books.find((b) => b.id === source);
      if (!book) throw new Error('복사할 교재를 선택해 주세요.');
      const namespace = randomUUID();
      let serial = 0;
      const copy = (nodes: ProgressNode[]): ProgressNode[] =>
        nodes.map((n) => ({
          ...n,
          id: `${namespace}-${++serial}`,
          children: copy(n.children),
        }));
      await save(copy(book.nodes));
    } catch (e) {
      setError(e instanceof Error ? e.message : '복사하지 못했어요.');
    }
  }
  return (
    <Sheet
      title="교재 등록"
      visible
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <Field
        label="교재 이름"
        placeholder="예: 초등 영단어 2권"
        value={title}
        onChangeText={setTitle}
        maxLength={200}
        editable={!saving}
      />
      <Btn
        title={extra ? '선택 정보 접기 ▴' : '버전·메모·기존 구성 복사 (선택) ▾'}
        secondary
        small
        disabled={saving}
        onPress={() => setExtra((x) => !x)}
      />
      {extra && (
        <>
          <Field
            label="버전·레벨 (선택)"
            value={edition}
            onChangeText={setEdition}
            maxLength={200}
            editable={!saving}
          />
          <Field
            label="메모 (선택)"
            value={notes}
            onChangeText={setNotes}
            multiline
            maxLength={5000}
            editable={!saving}
          />
          {state.books.length > 0 && (
            <Picker
              label="기존 교재 구성 복사"
              value={source}
              disabled={saving}
              empty="새 구성 직접 입력"
              options={state.books.map((b) => ({
                id: b.id,
                label: `${b.title} ${b.edition} · ${state.students.find((s) => s.id === b.studentId)?.name}`,
              }))}
              onChange={(id) => {
                setSource(id);
                const book = state.books.find((b) => b.id === id);
                if (book) {
                  setTitle(book.title);
                  setEdition(book.edition);
                  setNotes(book.notes);
                }
              }}
            />
          )}
        </>
      )}
      {source ? (
        <>
          <Text style={ui.muted}>
            선택한 교재의 구성만 복사해요. 완료 체크는 복사하지 않아요.
          </Text>
          {!!error && (
            <Text accessibilityRole="alert" style={ui.error}>
              {error}
            </Text>
          )}
          <Btn
            title={saving ? '저장 중…' : '복사해서 진도표 만들기'}
            disabled={saving || !title.trim()}
            onPress={() => void copyBook()}
          />
          <Btn
            title="직접 구성 입력하기"
            secondary
            disabled={saving}
            onPress={() => setSource(null)}
          />
        </>
      ) : (
        <OutlineForm onBuild={save} busy={saving} disabled={!title.trim()} />
      )}
      {!title.trim() && (
        <Text style={ui.muted}>교재 이름을 입력하면 만들 수 있어요.</Text>
      )}
    </Sheet>
  );
}
