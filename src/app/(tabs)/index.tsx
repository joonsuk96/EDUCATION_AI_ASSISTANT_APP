import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useStore } from '@/data/context';
import {
  finalGrade,
  gradeScore,
  leafNodes,
  speechSummary,
} from '@/domain/model';
import { Btn, C, Card, Empty, Screen, ui } from '@/components/ui';
import { LearningHero } from '@/components/learning-hero';
import { StudentAvatar } from '@/components/student-avatar';
export default function Today() {
  const { state } = useStore(),
    today = new Date().toDateString();
  const exams = state.exams.filter(
      (x) => new Date(x.capturedAt).toDateString() === today,
    ),
    pending = state.exams.filter((x) => !x.studentId);
  const checks = state.books.reduce(
    (sum, b) =>
      sum +
      Object.values(b.checked).filter(
        (x) => new Date(x).toDateString() === today,
      ).length,
    0,
  );
  return (
    <Screen
      title="우리들의 배움 교실"
      subtitle={new Date().toLocaleDateString('ko-KR', {
        month: 'long',
        day: 'numeric',
        weekday: 'long',
      })}
      action={
        <Btn
          title="설정"
          small
          secondary
          onPress={() => router.push('/settings')}
        />
      }
    >
      <LearningHero
        students={state.students.length}
        checks={checks}
        exams={exams.length}
      />
      {pending.length > 0 && (
        <Card>
          <Text style={ui.h2}>학생 연결이 필요한 채점 {pending.length}건</Text>
          {pending.map((x) => (
            <Btn
              key={x.id}
              title={`${finalGrade(x).studentName || '이름 미인식'} · ${new Date(x.capturedAt).toLocaleDateString('ko-KR')}`}
              secondary
              onPress={() =>
                router.push({ pathname: '/exam/[id]', params: { id: x.id } })
              }
            />
          ))}
        </Card>
      )}
      <Text style={ui.h2}>🌱 배움친구들의 발자국</Text>
      {!state.students.length && (
        <Empty
          title="첫 배움친구를 만나볼까요?"
          description="학생과 교재를 등록하면, 작은 성장의 발자국을 함께 기록할 수 있어요."
        >
          <Btn
            title="＋ 배움친구 등록하기"
            onPress={() => router.push('/students')}
          />
        </Empty>
      )}
      {state.students.map((student) => (
        <Pressable
          key={student.id}
          onPress={() =>
            router.push({
              pathname: '/student/[id]',
              params: { id: student.id },
            })
          }
        >
          <Card>
            <View style={ui.spread}>
              <View style={ui.row}>
                <StudentAvatar seed={student.id} />
                <Text style={ui.h2}>{student.name}</Text>
              </View>
              <Text style={ui.muted}>진도 보기 ›</Text>
            </View>
            {state.books
              .filter((b) => b.studentId === student.id)
              .map((b) => {
                const leaves = leafNodes(b.nodes);
                const next = leaves.find((x) => !b.checked[x.id]);
                return (
                  <View key={b.id} style={{ gap: 4 }}>
                    <Text style={ui.body}>
                      {b.title} {b.edition} · {Object.keys(b.checked).length}/
                      {leaves.length}
                    </Text>
                    <Text style={ui.muted}>
                      {next
                        ? `다음 미완료 항목: ${next.label}`
                        : leaves.length
                          ? '모든 항목 완료'
                          : '진도표를 구성해 주세요'}
                    </Text>
                    <View
                      style={{
                        height: 7,
                        backgroundColor: C.soft,
                        borderRadius: 6,
                        marginTop: 5,
                      }}
                    >
                      <View
                        style={{
                          height: 7,
                          backgroundColor: C.primary,
                          borderRadius: 6,
                          width: `${leaves.length ? (Object.keys(b.checked).length / leaves.length) * 100 : 0}%`,
                        }}
                      />
                    </View>
                  </View>
                );
              })}
          </Card>
        </Pressable>
      ))}
      {exams.length > 0 && (
        <>
          <Text style={ui.h2}>오늘 채점 기록</Text>
          {exams.map((e) => (
            <Pressable
              key={e.id}
              onPress={() =>
                router.push({ pathname: '/exam/[id]', params: { id: e.id } })
              }
            >
              <Card>
                <Text style={ui.h2}>
                  {state.students.find((x) => x.id === e.studentId)?.name ||
                    '학생 미연결'}
                </Text>
                <Text style={ui.title}>{gradeScore(finalGrade(e)).label}</Text>
                <Text style={ui.muted}>{speechSummary(finalGrade(e))}</Text>
              </Card>
            </Pressable>
          ))}
        </>
      )}
    </Screen>
  );
}
