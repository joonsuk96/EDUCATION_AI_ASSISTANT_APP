import { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useStore } from '@/data/context';
import {
  allNodeIds,
  assert,
  deleteNode,
  leafNodes,
  mapNode,
  moveNode,
  progressRows,
  withOutline,
  type ProgressNode,
} from '@/domain/model';
import {
  Btn,
  C,
  Card,
  Chip,
  confirmAction,
  dateLabel,
  Field,
  notify,
  Screen,
  Sheet,
  ui,
  useTask,
} from '@/components/ui';
import { OutlineForm } from './forms';
export default function BookDetail() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { state, commit } = useStore(),
    task = useTask();
  const book = state.books.find((x) => x.id === id),
    [mode, setMode] = useState<'check' | 'edit'>('check');
  const [edit, setEdit] = useState(false),
    [rebuild, setRebuild] = useState(false),
    [title, setTitle] = useState(''),
    [edition, setEdition] = useState(''),
    [notes, setNotes] = useState(''),
    [extra, setExtra] = useState(false),
    [page, setPage] = useState(0);
  const [editingNode, setEditingNode] = useState<string | null>(null),
    [label, setLabel] = useState('');
  if (!book)
    return (
      <Screen title="교재가 없어요">
        <Btn title="학생 목록" onPress={() => router.replace('/students')} />
      </Screen>
    );
  const rows = progressRows(book.nodes);
  const pages = Math.max(1, Math.ceil(rows.length / 10));
  const currentPage = Math.min(page, pages - 1);
  const updateNodes = async (
    change: (nodes: ProgressNode[]) => ProgressNode[],
  ) =>
    commit((s) => ({
      ...s,
      books: s.books.map((b) =>
        b.id === id ? withOutline(b, change(b.nodes)) : b,
      ),
    }));
  const action = (fn: () => Promise<void>) => void task.run(fn);
  const editNode = (node: ProgressNode) => {
    setEditingNode(node.id);
    setLabel(node.label);
  };
  return (
    <Screen
      title={book.title}
      subtitle={`${state.students.find((x) => x.id === book.studentId)?.name} · ${book.edition || '진도표'}`}
      action={
        <Btn title="뒤로" secondary small onPress={() => router.back()} />
      }
    >
      <Card>
        <View style={ui.spread}>
          <Text style={ui.h2}>학습 진도</Text>
          <Text style={ui.title}>
            {Object.keys(book.checked).length}
            <Text style={ui.muted}> / {leafNodes(book.nodes).length}</Text>
          </Text>
        </View>
        {book.notes ? <Text style={ui.muted}>{book.notes}</Text> : null}
        <View style={ui.row}>
          <Chip
            label="체크표"
            selected={mode === 'check'}
            onPress={() => setMode('check')}
          />
          <Chip
            label="구성 편집"
            selected={mode === 'edit'}
            onPress={() => setMode('edit')}
          />
          <Btn
            title="이 교재 채점"
            small
            onPress={() =>
              router.push({
                pathname: '/scan',
                params: { studentId: book.studentId, bookId: id },
              })
            }
          />
        </View>
      </Card>
      {mode === 'check' ? (
        <>
          <Text style={ui.muted}>
            칸을 눌러 체크·해제하세요. 체크한 칸을 길게 누르면 날짜를 확인할 수
            있어요. 표는 가로로 스크롤할 수 있어요.
          </Text>
          {!book.nodes.length && (
            <Text style={ui.muted}>구성 편집에서 첫 항목을 추가해 주세요.</Text>
          )}
          {rows.slice(currentPage * 10, currentPage * 10 + 10).map((row) => (
            <Card key={row.id}>
              <Text style={ui.h2}>{row.label}</Text>
              <FlatList
                horizontal
                data={row.cells}
                keyExtractor={(cell) => cell.id}
                initialNumToRender={5}
                maxToRenderPerBatch={5}
                windowSize={3}
                getItemLayout={(_, index) => ({
                  length: 104,
                  offset: 104 * index,
                  index,
                })}
                contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
                renderItem={({ item: cell }) => (
                  <Pressable
                    key={cell.id}
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${row.label} ${cell.label}`}
                    accessibilityState={{ checked: !!book.checked[cell.id] }}
                    onLongPress={() =>
                      book.checked[cell.id] &&
                      notify(`완료: ${dateLabel(book.checked[cell.id])}`)
                    }
                    onPress={() =>
                      action(async () =>
                        commit((s) => ({
                          ...s,
                          books: s.books.map((b) => {
                            if (b.id !== id) return b;
                            assert(
                              leafNodes(b.nodes).some((n) => n.id === cell.id),
                              '구성이 바뀌었어요. 다시 확인해 주세요.',
                            );
                            const checked = { ...b.checked };
                            if (checked[cell.id]) delete checked[cell.id];
                            else checked[cell.id] = new Date().toISOString();
                            return { ...b, checked };
                          }),
                        })),
                      )
                    }
                    style={{
                      width: 96,
                      minHeight: 90,
                      borderRadius: 23,
                      padding: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      backgroundColor: book.checked[cell.id]
                        ? '#FFF0BC'
                        : '#FCFDFF',
                      borderWidth: 2,
                      borderBottomWidth: 4,
                      borderColor: book.checked[cell.id] ? '#E6C76F' : C.line,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 25,
                        color: C.primaryDeep,
                        fontWeight: '800',
                      }}
                    >
                      {book.checked[cell.id] ? '★' : '○'}
                    </Text>
                    <Text
                      style={{
                        color: C.ink,
                        fontSize: 12,
                        textAlign: 'center',
                      }}
                    >
                      {cell.label}
                    </Text>
                  </Pressable>
                )}
              />
            </Card>
          ))}
          {pages > 1 && (
            <View style={ui.spread}>
              <Btn
                title="이전"
                small
                secondary
                disabled={currentPage === 0}
                onPress={() => setPage(currentPage - 1)}
              />
              <Text style={ui.muted}>
                {currentPage + 1} / {pages}
              </Text>
              <Btn
                title="다음"
                small
                secondary
                disabled={currentPage + 1 >= pages}
                onPress={() => setPage(currentPage + 1)}
              />
            </View>
          )}
        </>
      ) : (
        <>
          <Text style={ui.muted}>
            이름·순서 변경 시 기존 체크가 유지됩니다. 항목 삭제는 그 아래 항목과
            체크도 삭제합니다.
          </Text>
          <Btn
            title="＋ 최상위 항목"
            secondary
            disabled={task.busy}
            onPress={() =>
              action(async () =>
                updateNodes((nodes) => [
                  ...nodes,
                  { id: randomUUID(), label: '새 항목', children: [] },
                ]),
              )
            }
          />
          {book.nodes.map((n) => (
            <NodeEditor
              key={n.id}
              node={n}
              depth={0}
              busy={task.busy}
              onRename={editNode}
              onMove={(nodeId, delta) =>
                action(async () =>
                  updateNodes((nodes) => moveNode(nodes, nodeId, delta)),
                )
              }
              onDelete={(nodeId) =>
                confirmAction(
                  '이 항목과 하위 항목, 해당 체크 기록을 삭제할까요?',
                  () =>
                    action(async () =>
                      updateNodes((nodes) => deleteNode(nodes, nodeId)),
                    ),
                )
              }
              onAdd={(n) => {
                const add = () =>
                  action(async () =>
                    updateNodes((nodes) =>
                      mapNode(nodes, n.id, (x) => ({
                        ...x,
                        children: [
                          ...x.children,
                          { id: randomUUID(), label: '새 항목', children: [] },
                        ],
                      })),
                    ),
                  );
                if (book.checked[n.id])
                  confirmAction(
                    '하위 항목을 추가하면 현재 항목의 완료 체크는 해제됩니다. 계속할까요?',
                    add,
                  );
                else add();
              }}
            />
          ))}
          <Btn
            title="교재 정보 수정"
            secondary
            onPress={() => {
              setTitle(book.title);
              setEdition(book.edition);
              setNotes(book.notes);
              setExtra(false);
              setEdit(true);
            }}
          />
          <Btn
            title="단계·개수로 전체 구성 다시 만들기"
            secondary
            onPress={() =>
              confirmAction(
                '현재 진도표와 체크 기록이 새 구성으로 교체됩니다. 계속할까요?',
                () => setRebuild(true),
              )
            }
          />
          <Btn
            title="교재 삭제"
            danger
            onPress={() =>
              confirmAction(
                '교재와 진도표를 삭제할까요? 채점 기록은 유지되며 교재 연결만 해제됩니다.',
                () =>
                  action(async () => {
                    await commit((s) => ({
                      ...s,
                      books: s.books.filter((b) => b.id !== id),
                      exams: s.exams.map((e) =>
                        e.bookId === id ? { ...e, bookId: null } : e,
                      ),
                    }));
                    router.back();
                  }),
              )
            }
          />
        </>
      )}
      <Sheet
        title="항목 이름 수정"
        visible={editingNode !== null}
        onClose={() => setEditingNode(null)}
      >
        <Field
          label="이름"
          value={label}
          onChangeText={setLabel}
          maxLength={100}
        />
        <Btn
          title="이름 저장"
          disabled={task.busy || !label.trim()}
          onPress={() =>
            action(async () => {
              await updateNodes((nodes) =>
                mapNode(nodes, editingNode!, (n) => ({
                  ...n,
                  label: label.trim(),
                })),
              );
              setEditingNode(null);
            })
          }
        />
      </Sheet>
      <Sheet
        title="교재 정보 수정"
        visible={edit}
        onClose={() => setEdit(false)}
      >
        <Field
          label="교재명"
          value={title}
          onChangeText={setTitle}
          maxLength={200}
        />
        <Btn
          title={extra ? '선택 정보 접기 ▴' : '버전·메모 수정 (선택) ▾'}
          small
          secondary
          onPress={() => setExtra((x) => !x)}
        />
        {extra && (
          <>
            <Field
              label="버전·레벨 (선택)"
              value={edition}
              onChangeText={setEdition}
              maxLength={200}
            />
            <Field
              label="추가 정보"
              value={notes}
              onChangeText={setNotes}
              multiline
              maxLength={5000}
            />
          </>
        )}
        <Btn
          title="정보 저장"
          disabled={task.busy || !title.trim()}
          onPress={() =>
            action(async () => {
              await commit((s) => ({
                ...s,
                books: s.books.map((b) =>
                  b.id === id
                    ? {
                        ...b,
                        title: title.trim(),
                        edition: edition.trim(),
                        notes: notes.trim(),
                      }
                    : b,
                ),
              }));
              setEdit(false);
            })
          }
        />
      </Sheet>
      {rebuild && (
        <Sheet
          title="진도표 전체 재구성"
          visible
          onClose={() => setRebuild(false)}
        >
          <OutlineForm
            onBuild={async (nodes) => {
              await updateNodes(() => nodes);
              setRebuild(false);
            }}
          />
        </Sheet>
      )}
    </Screen>
  );
}
type EditorProps = {
  node: ProgressNode;
  depth: number;
  busy: boolean;
  onRename: (node: ProgressNode) => void;
  onMove: (id: string, delta: number) => void;
  onDelete: (id: string) => void;
  onAdd: (node: ProgressNode) => void;
};
function NodeEditor(props: EditorProps) {
  const { node, depth, busy, onRename, onMove, onDelete, onAdd } = props,
    [open, setOpen] = useState(false);
  return (
    <View
      style={{
        gap: 10,
        paddingLeft: depth ? 10 : 0,
        borderLeftWidth: depth ? 2 : 0,
        borderLeftColor: C.line,
      }}
    >
      <Card>
        <Pressable onPress={() => setOpen((x) => !x)}>
          <Text style={ui.h2}>
            {node.children.length ? (open ? '▾ ' : '▸ ') : '☐ '}
            {node.label}
          </Text>
          <Text style={ui.muted}>
            {node.children.length
              ? `하위 ${node.children.length}개 · 총 ${leafNodes([node]).length}개 체크 항목`
              : '체크 항목'}
          </Text>
        </Pressable>
        <View style={ui.row}>
          <Btn
            title="이름"
            small
            secondary
            disabled={busy}
            onPress={() => onRename(node)}
          />
          <Btn
            title="↑"
            small
            secondary
            disabled={busy}
            onPress={() => onMove(node.id, -1)}
          />
          <Btn
            title="↓"
            small
            secondary
            disabled={busy}
            onPress={() => onMove(node.id, 1)}
          />
          <Btn
            title="＋ 하위"
            small
            secondary
            disabled={busy || depth >= 10 || allNodeIds([node]).length >= 4000}
            onPress={() => {
              onAdd(node);
              setOpen(true);
            }}
          />
          <Btn
            title="삭제"
            small
            danger
            disabled={busy}
            onPress={() => onDelete(node.id)}
          />
        </View>
      </Card>
      {open &&
        node.children.map((child) => (
          <NodeEditor
            key={child.id}
            {...props}
            node={child}
            depth={depth + 1}
          />
        ))}
    </View>
  );
}
