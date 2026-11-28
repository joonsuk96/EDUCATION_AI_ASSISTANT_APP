import { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useStore } from '@/data/context';
import {
  assert,
  balance,
  cancelOrder,
  grant,
  redeem,
  reverseGrant,
  type Product,
} from '@/domain/model';
import {
  Btn,
  Card,
  Chip,
  confirmAction,
  dateLabel,
  Empty,
  Field,
  notify,
  Picker,
  Screen,
  Sheet,
  ui,
  useTask,
} from '@/components/ui';
export default function RewardsScreen() {
  const params = useLocalSearchParams<{ studentId?: string }>();
  return (
    <RewardsSession
      key={params.studentId || ''}
      initialStudentId={params.studentId || null}
    />
  );
}
function RewardsSession({
  initialStudentId,
}: {
  initialStudentId: string | null;
}) {
  const { state, commit } = useStore(),
    task = useTask();
  const [studentId, setStudentId] = useState<string | null>(initialStudentId),
    [tab, setTab] = useState<'points' | 'shop' | 'orders'>('points');
  const [amount, setAmount] = useState('50'),
    [reason, setReason] = useState(''),
    [productEdit, setProductEdit] = useState<Product | 'new' | null>(null),
    [name, setName] = useState(''),
    [cost, setCost] = useState(''),
    [stock, setStock] = useState('');
  const student = state.students.find((x) => x.id === studentId),
    now = () => new Date().toISOString();
  const editProduct = (p?: Product) => {
    setProductEdit(p || 'new');
    setName(p?.name || '');
    setCost(p ? String(p.cost) : '');
    setStock(p ? String(p.stock) : '');
  };
  return (
    <Screen
      title="반짝반짝 칭찬상점"
      subtitle="작은 노력에 차곡차곡 쌓이는 칭찬"
    >
      <Card>
        <Picker
          label="학생 선택"
          value={studentId}
          options={state.students.map((s) => ({
            id: s.id,
            label: `${s.name} · ${s.notes || '메모 없음'}`,
          }))}
          onChange={setStudentId}
          empty="학생을 선택해 주세요"
        />
        <View style={ui.spread}>
          <Text style={ui.muted}>
            {student ? `${student.name}의 잔액` : '전체 학생 미사용 포인트'}
          </Text>
          <Text style={ui.title}>
            {(student
              ? balance(state, student.id)
              : state.students.reduce((sum, s) => sum + balance(state, s.id), 0)
            ).toLocaleString()}
            P
          </Text>
        </View>
        <Text style={ui.muted}>
          1P = 상품 교환 기준 1원 · 준비한 실물 상품으로 교환해요.
        </Text>
      </Card>
      <View style={ui.row}>
        <Chip
          label="지급·내역"
          selected={tab === 'points'}
          onPress={() => setTab('points')}
        />
        <Chip
          label="상품"
          selected={tab === 'shop'}
          onPress={() => setTab('shop')}
        />
        <Chip
          label="교환 기록"
          selected={tab === 'orders'}
          onPress={() => setTab('orders')}
        />
      </View>
      {tab === 'points' && (
        <>
          <Card>
            <Text style={ui.h2}>칭찬 포인트 지급</Text>
            <Field
              label="포인트"
              keyboardType="number-pad"
              value={amount}
              onChangeText={setAmount}
            />
            <Field
              label="지급 사유"
              placeholder="예: 단어시험 만점, 친구 도와주기"
              value={reason}
              onChangeText={setReason}
              maxLength={1000}
            />
            <Btn
              title={
                student
                  ? `${student.name}에게 지급`
                  : '먼저 학생을 선택해 주세요'
              }
              disabled={!student || task.busy}
              onPress={() =>
                confirmAction(
                  `${student?.name}에게 ${amount}P를 지급할까요?`,
                  () =>
                    void task.run(async () => {
                      assert(studentId, '학생을 선택해 주세요.');
                      const id = randomUUID();
                      await commit((s) =>
                        grant(s, {
                          id,
                          studentId,
                          amount: Number(amount),
                          reason: reason.trim(),
                          createdAt: now(),
                        }),
                      );
                      setReason('');
                      notify('포인트를 지급했어요.');
                    }),
                  false,
                )
              }
            />
          </Card>
          <Text style={ui.h2}>지급·사용 내역</Text>
          {!state.ledger.filter((x) => !studentId || x.studentId === studentId)
            .length && <Text style={ui.muted}>아직 포인트 내역이 없어요.</Text>}
          {state.ledger
            .filter((x) => !studentId || x.studentId === studentId)
            .map((e) => (
              <Card key={e.id}>
                <View style={ui.spread}>
                  <Text style={ui.h2}>
                    {state.students.find((s) => s.id === e.studentId)?.name}
                  </Text>
                  <Text style={ui.h2}>
                    {e.amount > 0 ? '+' : ''}
                    {e.amount.toLocaleString()}P
                  </Text>
                </View>
                <Text style={ui.body}>{e.reason}</Text>
                <Text style={ui.muted}>{dateLabel(e.createdAt)}</Text>
                {e.amount > 0 &&
                  !e.reverses &&
                  !e.orderId &&
                  !state.ledger.some((x) => x.reverses === e.id) && (
                    <Btn
                      title="이 지급 취소"
                      small
                      danger
                      disabled={task.busy}
                      onPress={() =>
                        confirmAction(
                          '잘못 지급한 포인트를 취소할까요? 취소 이력은 남습니다.',
                          () =>
                            void task.run(async () => {
                              await commit((s) =>
                                reverseGrant(s, e.id, randomUUID(), now()),
                              );
                            }),
                        )
                      }
                    />
                  )}
              </Card>
            ))}
        </>
      )}
      {tab === 'shop' && (
        <>
          <Btn title="＋ 상품 등록" onPress={() => editProduct()} />
          {!state.products.some((p) => !p.archived) && (
            <Empty
              title="준비한 상품을 등록해 주세요"
              description="상품명, 교환 포인트와 재고를 입력하세요. 실제 전달 시 교환 버튼을 누르면 잔액과 재고가 함께 차감됩니다."
            />
          )}
          {state.products
            .filter((p) => !p.archived)
            .map((p) => (
              <Card key={p.id}>
                <View style={ui.spread}>
                  <Text style={ui.h2}>{p.name}</Text>
                  <Text style={ui.h2}>{p.cost.toLocaleString()}P</Text>
                </View>
                <Text style={ui.muted}>남은 재고 {p.stock}개</Text>
                <View style={ui.row}>
                  <Btn
                    title="상품 전달·포인트 차감"
                    disabled={
                      !student ||
                      task.busy ||
                      p.stock < 1 ||
                      balance(state, student.id) < p.cost
                    }
                    onPress={() =>
                      confirmAction(
                        `${student?.name}에게 ${p.name} 1개를 전달하고 ${p.cost}P를 차감할까요?`,
                        () =>
                          void task.run(async () => {
                            assert(studentId, '학생을 선택해 주세요.');
                            const id = randomUUID();
                            await commit((s) =>
                              redeem(s, studentId, p.id, id, now()),
                            );
                            notify('상품 교환을 기록했어요.');
                          }),
                        false,
                      )
                    }
                  />
                  <Btn
                    title="수정"
                    small
                    secondary
                    onPress={() => editProduct(p)}
                  />
                  <Btn
                    title="삭제"
                    small
                    danger
                    onPress={() =>
                      confirmAction(
                        '이 상품을 목록에서 삭제할까요? 이전 교환 기록은 남습니다.',
                        () =>
                          void task.run(async () => {
                            await commit((s) => ({
                              ...s,
                              products: s.products.map((x) =>
                                x.id === p.id ? { ...x, archived: true } : x,
                              ),
                            }));
                          }),
                      )
                    }
                  />
                </View>
              </Card>
            ))}
        </>
      )}
      {tab === 'orders' && (
        <>
          {!state.orders.length && (
            <Text style={ui.muted}>아직 상품 교환 기록이 없어요.</Text>
          )}
          {state.orders
            .filter((o) => !studentId || o.studentId === studentId)
            .map((o) => (
              <Card key={o.id}>
                <Text style={ui.h2}>
                  {o.productName} · {o.cost.toLocaleString()}P
                </Text>
                <Text style={ui.body}>
                  {state.students.find((s) => s.id === o.studentId)?.name} ·{' '}
                  {o.cancelled ? '교환 취소됨' : '상품 전달 완료'}
                </Text>
                <Text style={ui.muted}>{dateLabel(o.createdAt)}</Text>
                {!o.cancelled && (
                  <Btn
                    title="교환 취소·포인트와 재고 복구"
                    danger
                    small
                    disabled={task.busy}
                    onPress={() =>
                      confirmAction(
                        '상품을 회수했나요? 포인트와 재고를 원래대로 돌리고 취소 기록을 남깁니다.',
                        () =>
                          void task.run(async () => {
                            await commit((s) => cancelOrder(s, o.id, now()));
                          }),
                      )
                    }
                  />
                )}
              </Card>
            ))}
        </>
      )}
      <Sheet
        title={productEdit === 'new' ? '상품 등록' : '상품 수정'}
        visible={!!productEdit}
        onClose={() => setProductEdit(null)}
      >
        <Field
          label="상품명"
          value={name}
          onChangeText={setName}
          maxLength={200}
        />
        <Field
          label="교환 포인트"
          keyboardType="number-pad"
          value={cost}
          onChangeText={setCost}
        />
        <Field
          label="현재 남은 재고"
          keyboardType="number-pad"
          value={stock}
          onChangeText={setStock}
        />
        <Btn
          title="상품 저장"
          disabled={task.busy}
          onPress={() =>
            void task.run(async () => {
              assert(name.trim(), '상품 이름을 입력해 주세요.');
              assert(
                Number.isSafeInteger(Number(cost)) &&
                  Number(cost) > 0 &&
                  Number(cost) <= 1000000,
                '교환 포인트는 1~1,000,000 사이 정수로 입력해 주세요.',
              );
              assert(
                stock.trim() &&
                  Number.isSafeInteger(Number(stock)) &&
                  Number(stock) >= 0 &&
                  Number(stock) <= 1000000,
                '재고는 0~1,000,000 사이 정수로 입력해 주세요.',
              );
              const id =
                productEdit && productEdit !== 'new'
                  ? productEdit.id
                  : randomUUID();
              await commit((s) => ({
                ...s,
                products: [
                  ...s.products.filter((p) => p.id !== id),
                  {
                    id,
                    name: name.trim(),
                    cost: Number(cost),
                    stock: Number(stock),
                    archived: false,
                  },
                ],
              }));
              setProductEdit(null);
            })
          }
        />
      </Sheet>
    </Screen>
  );
}
