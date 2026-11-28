import { useEffect, useRef, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useStore } from '@/data/context';
import {
  assert,
  finalGrade,
  examPhotos,
  gradeScore,
  questionLabel,
  grant,
  speechSummary,
  type GradeItem,
  type Verdict,
} from '@/domain/model';
import {
  Btn,
  Card,
  Chip,
  confirmAction,
  dateLabel,
  Field,
  notify,
  Picker,
  Screen,
  Sheet,
  ui,
  useTask,
} from '@/components/ui';
import { gradePhotos } from './client';
import { speakGrade } from './speech';
const labels: Record<Verdict, string> = {
  correct: '정답',
  incorrect: '오답',
  unreadable: '글씨 판독 불가',
  uncertain: '확인 필요',
};
export default function ExamDetail() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { state, commit } = useStore(),
    task = useTask();
  const exam = state.exams.find((x) => x.id === id),
    [link, setLink] = useState(false),
    [studentId, setStudentId] = useState<string | null>(null),
    [photoIndex, setPhotoIndex] = useState(0);
  const [history, setHistory] = useState<string | null>(null),
    [editing, setEditing] = useState<GradeItem | null>(null),
    [verdict, setVerdict] = useState<Verdict>('correct'),
    [reason, setReason] = useState('');
  const [points, setPoints] = useState('50'),
    [reward, setReward] = useState(false),
    controller = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );
  if (!exam)
    return (
      <Screen title="채점 기록이 없어요">
        <Btn title="돌아가기" onPress={() => router.replace('/')} />
      </Screen>
    );
  const final = finalGrade(exam),
    selected =
      history && history !== exam.finalAttemptId
        ? exam.attempts.find((a) => a.id === history)
        : undefined,
    grade = selected?.grade || final;
  const currentStudent = state.students.find((x) => x.id === exam.studentId),
    score = gradeScore(grade),
    photos = examPhotos(exam);
  return (
    <Screen
      title={
        currentStudent ? `${currentStudent.name}의 채점` : '학생 미연결 채점'
      }
      subtitle={dateLabel(exam.capturedAt)}
      action={
        <Btn
          title="뒤로"
          small
          secondary
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace('/')
          }
        />
      }
    >
      <Card>
        <Text style={ui.h2}>
          {grade.scope || exam.bookLabel || grade.bookTitle || '단어시험 채점'}
        </Text>
        <Text style={ui.muted}>
          시험지 {photos.length}장 · 사진 이름:{' '}
          {grade.studentName || '인식되지 않음'}
        </Text>
        {!exam.studentId && (
          <Text style={ui.error}>
            학생을 선택해야 학생별 기록에 표시됩니다.
          </Text>
        )}
        {exam.identityNotice ? (
          <Text style={ui.error}>{exam.identityNotice}</Text>
        ) : null}
        <Btn
          title="학생 연결 변경"
          secondary
          disabled={task.busy}
          onPress={() => {
            setStudentId(exam.studentId);
            setLink(true);
          }}
        />
      </Card>
      <Image
        source={{ uri: photos[Math.min(photoIndex, photos.length - 1)] }}
        style={{
          width: '100%',
          height: 300,
          borderRadius: 22,
          backgroundColor: '#E5F2FF',
        }}
        resizeMode="contain"
      />
      {photos.length > 1 && (
        <View style={ui.row}>
          {photos.map((_, i) => (
            <Chip
              key={i}
              label={`${i + 1}쪽`}
              selected={i === Math.min(photoIndex, photos.length - 1)}
              onPress={() => setPhotoIndex(i)}
            />
          ))}
        </View>
      )}
      <Card>
        <View style={ui.spread}>
          <Text style={ui.h2}>
            {selected ? '이전 채점 결과' : '최종 채점 결과'}
          </Text>
          <Text style={ui.h2}>{score.label}</Text>
        </View>
        <Text style={ui.body}>{speechSummary(grade)}</Text>
        <View style={ui.row}>
          <Btn
            title="음성 다시 듣기"
            secondary
            disabled={task.busy}
            onPress={() =>
              void task.run(async () =>
                speakGrade(grade, true, () =>
                  notify('한국어 음성 설정을 확인해 주세요.'),
                ),
              )
            }
          />
          <Btn
            title={task.busy ? '처리 중…' : '사진 전체 재채점'}
            disabled={task.busy}
            onPress={() =>
              void task.run(async () => {
                controller.current = new AbortController();
                const timer = setTimeout(
                  () => controller.current?.abort(),
                  200000,
                );
                try {
                  const result = await gradePhotos(
                      examPhotos(exam),
                      controller.current.signal,
                    ),
                    attemptId = randomUUID();
                  void speakGrade(result).catch(() => {});
                  await commit((s) => {
                    const current = s.exams.find((x) => x.id === id);
                    assert(current, '채점 기록이 삭제됐어요.');
                    return {
                      ...s,
                      exams: s.exams.map((x) =>
                        x.id === id
                          ? {
                              ...x,
                              attempts: [
                                ...x.attempts,
                                {
                                  id: attemptId,
                                  createdAt: new Date().toISOString(),
                                  source: 'ai',
                                  grade: result,
                                },
                              ],
                              finalAttemptId: attemptId,
                            }
                          : x,
                      ),
                    };
                  });
                  setHistory(null);
                } finally {
                  clearTimeout(timer);
                  controller.current = null;
                }
              })
            }
          />
          <Btn
            title="새로 촬영"
            secondary
            disabled={task.busy}
            onPress={() =>
              router.push({
                pathname: '/scan',
                params: {
                  studentId: exam.studentId || '',
                },
              })
            }
          />
        </View>
      </Card>
      {grade.issue ? <Text style={ui.error}>{grade.issue}</Text> : null}
      <Text style={ui.h2}>문항별 결과</Text>
      {grade.items.map((item) => (
        <Card key={item.number}>
          <View style={ui.spread}>
            <Text style={ui.h2}>{questionLabel(item.number)}</Text>
            <Chip
              label={labels[item.verdict]}
              selected={item.verdict === 'correct'}
            />
          </View>
          <Text style={ui.muted}>
            문제: {item.question || '문제 인식 없음'}
          </Text>
          <Text style={ui.body}>
            작성 답안: {item.answer || '(빈칸 또는 판독 불가)'}
          </Text>
          {item.reason ? <Text style={ui.muted}>{item.reason}</Text> : null}
          {!selected && (
            <Btn
              title="판정 수정"
              small
              secondary
              disabled={task.busy}
              onPress={() => {
                setEditing(item);
                setVerdict(item.verdict);
                setReason(item.reason);
              }}
            />
          )}
        </Card>
      ))}
      {exam.studentId && (
        <Btn
          title="이 시험 칭찬 포인트 지급"
          disabled={task.busy || !!selected}
          onPress={() => setReward(true)}
        />
      )}
      <Text style={ui.h2}>채점 이력 · {exam.attempts.length}회</Text>
      <Btn title="최종 결과 보기" secondary onPress={() => setHistory(null)} />
      {selected && (
        <Btn
          title="이 결과를 최종 결과로 선택"
          secondary
          disabled={task.busy}
          onPress={() =>
            void task.run(async () => {
              await commit((s) => ({
                ...s,
                exams: s.exams.map((x) =>
                  x.id === id ? { ...x, finalAttemptId: selected.id } : x,
                ),
              }));
              setHistory(null);
            })
          }
        />
      )}
      {[...exam.attempts].reverse().map((a) => (
        <Btn
          key={a.id}
          title={`${a.id === exam.finalAttemptId ? '✓ 최종 · ' : ''}${dateLabel(a.createdAt)} · ${gradeScore(a.grade).label} · ${a.source === 'teacher' ? '직접 수정' : 'AI 채점'}`}
          secondary
          onPress={() => setHistory(a.id)}
        />
      ))}
      <Sheet title="학생 연결" visible={link} onClose={() => setLink(false)}>
        <Text style={ui.muted}>
          사진 속 이름과 등록 정보를 확인하고 선택하세요. 포인트를 지급한 시험은
          다른 학생에게 옮길 수 없어요.
        </Text>
        <Picker
          label="학생"
          value={studentId}
          options={state.students.map((x) => ({
            id: x.id,
            label: `${x.name} · ${x.notes || '메모 없음'}`,
          }))}
          onChange={(value) => {
            setStudentId(value);
          }}
          empty="미연결"
        />
        <Btn
          title="연결 저장"
          disabled={task.busy}
          onPress={() =>
            void task.run(async () => {
              await commit((s) => {
                const current = s.exams.find((x) => x.id === id);
                assert(current, '기록이 없어요.');
                assert(
                  current.studentId === studentId ||
                    !s.ledger.some((e) => e.examId === id),
                  '포인트 지급 이력이 있어 학생을 변경할 수 없어요.',
                );
                return {
                  ...s,
                  exams: s.exams.map((x) =>
                    x.id === id
                      ? {
                          ...x,
                          studentId,
                          bookId: x.studentId === studentId ? x.bookId : null,
                          identityNotice: '',
                        }
                      : x,
                  ),
                };
              });
              setLink(false);
            })
          }
        />
      </Sheet>
      <Sheet
        title={`${editing?.number || ''}번 판정 수정`}
        visible={!!editing}
        onClose={() => setEditing(null)}
      >
        <View style={ui.row}>
          {(Object.keys(labels) as Verdict[]).map((v) => (
            <Chip
              key={v}
              label={labels[v]}
              selected={v === verdict}
              onPress={() => setVerdict(v)}
            />
          ))}
        </View>
        <Field
          label="수정 사유"
          value={reason}
          onChangeText={setReason}
          multiline
          maxLength={1500}
        />
        <Btn
          title="새 수정 이력으로 저장"
          disabled={task.busy}
          onPress={() =>
            void task.run(async () => {
              await commit((s) => ({
                ...s,
                exams: s.exams.map((x) => {
                  if (x.id !== id) return x;
                  const grade = finalGrade(x),
                    attemptId = randomUUID();
                  return {
                    ...x,
                    attempts: [
                      ...x.attempts,
                      {
                        id: attemptId,
                        createdAt: new Date().toISOString(),
                        source: 'teacher',
                        grade: {
                          ...grade,
                          items: grade.items.map((i) =>
                            i.number === editing?.number
                              ? {
                                  ...i,
                                  verdict,
                                  reason:
                                    reason.trim() ||
                                    (verdict !== 'correct'
                                      ? '선생님이 직접 판정을 수정했습니다.'
                                      : ''),
                                }
                              : i,
                          ),
                        },
                      },
                    ],
                    finalAttemptId: attemptId,
                  };
                }),
              }));
              setEditing(null);
              setHistory(null);
            })
          }
        />
      </Sheet>
      <Sheet
        title="칭찬 포인트 지급"
        visible={reward}
        onClose={() => setReward(false)}
      >
        <Field
          label="지급 포인트"
          keyboardType="number-pad"
          value={points}
          onChangeText={setPoints}
        />
        <Btn
          title="지급 확정"
          disabled={task.busy}
          onPress={() =>
            confirmAction(
              `${currentStudent?.name} 학생에게 ${points}P를 지급할까요?`,
              () =>
                void task.run(async () => {
                  const entryId = randomUUID();
                  await commit((s) => {
                    const x = s.exams.find((x) => x.id === id);
                    assert(x?.studentId, '학생을 연결해 주세요.');
                    return grant(s, {
                      id: entryId,
                      studentId: x.studentId,
                      amount: Number(points),
                      reason: '단어시험 칭찬',
                      createdAt: new Date().toISOString(),
                      examId: id,
                    });
                  });
                  setReward(false);
                  notify('포인트를 지급했어요.');
                }),
              false,
            )
          }
        />
      </Sheet>
    </Screen>
  );
}
