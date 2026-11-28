import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useStore } from '@/data/context';
import { balance } from '@/domain/model';
import { StudentAvatar } from '@/components/student-avatar';
import {
  Btn,
  Card,
  Empty,
  Field,
  Screen,
  Sheet,
  ui,
  useTask,
} from '@/components/ui';
export default function StudentsScreen() {
  const { state, commit } = useStore(),
    task = useTask();
  const [query, setQuery] = useState(''),
    [open, setOpen] = useState(false),
    [name, setName] = useState(''),
    [notes, setNotes] = useState(''),
    [extra, setExtra] = useState(false);
  return (
    <Screen
      title="우리 반 배움친구"
      subtitle={`${state.students.length}명의 배움을 기록해요`}
      action={
        <Btn
          title="＋ 등록"
          small
          onPress={() => {
            setName('');
            setNotes('');
            setExtra(false);
            setOpen(true);
          }}
        />
      }
    >
      <Field
        label="학생 검색"
        placeholder="이름이나 반·메모 검색"
        value={query}
        onChangeText={setQuery}
      />
      {!state.students.length && (
        <Empty
          title="첫 학생을 등록해 주세요"
          description="학생과 교재를 등록하면 진도표, 채점 기록, 포인트를 한곳에서 볼 수 있어요."
        />
      )}
      {state.students
        .filter((s) => `${s.name} ${s.notes}`.includes(query))
        .map((s) => (
          <Pressable
            key={s.id}
            onPress={() =>
              router.push({ pathname: '/student/[id]', params: { id: s.id } })
            }
          >
            <Card>
              <View style={ui.spread}>
                <View style={ui.row}>
                  <StudentAvatar seed={s.id} />
                  <Text style={ui.h2}>{s.name}</Text>
                </View>
                <Text style={ui.body}>
                  ⭐ {balance(state, s.id).toLocaleString()}P ›
                </Text>
              </View>
              <Text style={ui.muted}>
                {s.notes ? `${s.notes} · ` : ''}교재{' '}
                {state.books.filter((b) => b.studentId === s.id).length}권
              </Text>
            </Card>
          </Pressable>
        ))}
      <Sheet title="학생 등록" visible={open} onClose={() => setOpen(false)}>
        <Field
          label="학생 이름 *"
          value={name}
          onChangeText={setName}
          maxLength={100}
        />
        <Btn
          title={extra ? '메모 접기 ▴' : '메모 추가 (선택) ▾'}
          small
          secondary
          onPress={() => setExtra((x) => !x)}
        />
        {extra && (
          <Field
            label="메모 (선택)"
            value={notes}
            onChangeText={setNotes}
            multiline
            maxLength={5000}
          />
        )}
        <Btn
          title="학생 저장"
          disabled={task.busy || !name.trim()}
          onPress={() =>
            void task.run(async () => {
              const id = randomUUID();
              await commit((s) => ({
                ...s,
                students: [
                  ...s.students,
                  {
                    id,
                    name: name.trim(),
                    notes: notes.trim(),
                    createdAt: new Date().toISOString(),
                  },
                ],
              }));
              setOpen(false);
              router.push({ pathname: '/student/[id]', params: { id } });
            })
          }
        />
      </Sheet>
    </Screen>
  );
}
