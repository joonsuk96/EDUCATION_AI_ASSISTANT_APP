import { removePhoto } from '@/data/photos';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useStore } from '@/data/context';
import {
  balance,
  finalGrade,
  gradeScore,
  examPhotos,
  leafNodes,
  removeStudent,
  speechSummary,
} from '@/domain/model';
import { BookSheet } from '@/features/books/forms';
import {
  Btn,
  Card,
  confirmAction,
  dateLabel,
  Empty,
  Field,
  Screen,
  Sheet,
  ui,
  useTask,
} from '@/components/ui';
export default function StudentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { state, commit } = useStore(),
    task = useTask();
  const student = state.students.find((x) => x.id === id);
  const [edit, setEdit] = useState(false),
    [addBook, setAddBook] = useState(false),
    [name, setName] = useState(''),
    [notes, setNotes] = useState(''),
    [date, setDate] = useState(''),
    [extra, setExtra] = useState(false);
  if (!student)
    return (
      <Screen title="학생을 찾지 못했어요">
        <Btn title="학생 목록" onPress={() => router.replace('/students')} />
      </Screen>
    );
  const books = state.books.filter((x) => x.studentId === id),
    exams = state.exams
      .filter((x) => x.studentId === id)
      .filter((x) => !date || localDate(x.capturedAt) === date);
  return (
    <Screen
      title={student.name}
      subtitle={student.notes || '학생별 진도와 기록'}
      action={
        <Btn title="뒤로" small secondary onPress={() => router.back()} />
      }
    >
      <Card>
        <View style={ui.spread}>
          <Text style={ui.muted}>사용 가능한 칭찬 포인트</Text>
          <Text style={ui.title}>{balance(state, id).toLocaleString()}P</Text>
        </View>
        <View style={ui.row}>
          <Btn
            title="이 학생 채점"
            onPress={() =>
              router.push({
                pathname: '/scan',
                params: { studentId: id },
              })
            }
          />
          <Btn
            title="포인트·상품"
            secondary
            onPress={() =>
              router.push({ pathname: '/rewards', params: { studentId: id } })
            }
          />
          <Btn
            title="학생 정보 수정"
            secondary
            small
            onPress={() => {
              setName(student.name);
              setNotes(student.notes);
              setExtra(false);
              setEdit(true);
            }}
          />
        </View>
      </Card>
      <View style={ui.spread}>
        <Text style={ui.h2}>교재와 진도표</Text>
        <Btn title="＋ 교재" small onPress={() => setAddBook(true)} />
      </View>
      {!books.length && (
        <Empty
          title="교재를 등록해 주세요"
          description="교재 이름과 항목 개수만 입력하면 체크표가 만들어져요."
        />
      )}
      {books.map((b) => (
        <Pressable
          key={b.id}
          onPress={() =>
            router.push({ pathname: '/book/[id]', params: { id: b.id } })
          }
        >
          <Card>
            <View style={ui.spread}>
              <Text style={ui.h2}>{b.title}</Text>
              <Text style={ui.body}>›</Text>
            </View>
            <Text style={ui.muted}>
              {b.edition ? `${b.edition} · ` : ''}
              {Object.keys(b.checked).length}/{leafNodes(b.nodes).length} 완료
            </Text>
            {b.notes ? <Text style={ui.muted}>{b.notes}</Text> : null}
          </Card>
        </Pressable>
      ))}
      <Text style={ui.h2}>채점 기록</Text>
      <Field
        label="날짜 검색 (비워 두면 전체)"
        placeholder="YYYY-MM-DD"
        value={date}
        onChangeText={setDate}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />
      {!exams.length && (
        <Text style={ui.muted}>해당하는 채점 기록이 없어요.</Text>
      )}
      {exams.map((e) => (
        <Pressable
          key={e.id}
          onPress={() =>
            router.push({ pathname: '/exam/[id]', params: { id: e.id } })
          }
        >
          <Card>
            <Text style={ui.h2}>
              {gradeScore(finalGrade(e)).label} · {examPhotos(e).length}장 채점
            </Text>
            <Text style={ui.muted}>
              {dateLabel(e.capturedAt)} · 채점 이력 {e.attempts.length}회
            </Text>
            <Text style={ui.body}>{speechSummary(finalGrade(e))}</Text>
          </Card>
        </Pressable>
      ))}
      <Btn
        title="학생 삭제"
        danger
        disabled={task.busy}
        onPress={() =>
          confirmAction(
            '이 학생의 정보·교재·진도·채점 사진·포인트·상품 교환 기록을 모두 삭제할까요? 삭제 후 복구할 수 없습니다. 이미 교환한 상품의 재고는 되돌리지 않습니다.',
            () =>
              void task.run(async () => {
                let photos: string[] = [];
                await commit((s) => {
                  photos = s.exams
                    .filter((exam) => exam.studentId === id)
                    .flatMap(examPhotos);
                  return removeStudent(s, id);
                });
                photos.forEach((uri) => {
                  try {
                    removePhoto(uri);
                  } catch {}
                });
                router.replace('/students');
              }),
          )
        }
      />
      <Sheet
        title="학생 정보 수정"
        visible={edit}
        onClose={() => setEdit(false)}
      >
        <Field
          label="학생 이름"
          value={name}
          onChangeText={setName}
          maxLength={100}
        />
        <Btn
          title={extra ? '메모 접기 ▴' : '메모 수정 (선택) ▾'}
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
          title="수정 저장"
          disabled={task.busy || !name.trim()}
          onPress={() =>
            void task.run(async () => {
              await commit((s) => ({
                ...s,
                students: s.students.map((x) =>
                  x.id === id
                    ? { ...x, name: name.trim(), notes: notes.trim() }
                    : x,
                ),
              }));
              setEdit(false);
            })
          }
        />
      </Sheet>
      {addBook && (
        <BookSheet
          studentId={id}
          onClose={() => setAddBook(false)}
          onCreated={(bookId) => {
            setAddBook(false);
            router.push({ pathname: '/book/[id]', params: { id: bookId } });
          }}
        />
      )}
    </Screen>
  );
}
function localDate(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
