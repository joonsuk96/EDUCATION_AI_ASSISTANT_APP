import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { brand } from '@/constants/brand';
import { C } from './ui';

export function LearningHero({
  students,
  checks,
  exams,
}: {
  students: number;
  checks: number;
  exams: number;
}) {
  return (
    <>
      <View style={styles.hero}>
        <View style={styles.greeting}>
          <Text style={styles.greetingText}>☀ 반가워요, 선생님!</Text>
        </View>
        <View style={styles.heroRow}>
          <View style={{ flex: 1, gap: 9 }}>
            <Text style={styles.title}>오늘도 한 뼘,{'\n'}함께 자라요!</Text>
            <Text style={styles.copy}>
              배움은 차곡차곡,{'\n'}칭찬은 반짝반짝.
            </Text>
          </View>
          <Image
            source={brand.teachers}
            resizeMode="contain"
            accessibilityLabel="함께 웃는 더배움터 선생님들"
            style={styles.teachers}
          />
        </View>
        <View style={styles.tape} />
      </View>
      <View style={styles.stats}>
        {[
          {
            icon: '🧒',
            label: '배움친구',
            value: students,
            color: '#FFF0BC',
            unit: '명',
          },
          {
            icon: '🌱',
            label: '오늘의 체크',
            value: checks,
            color: C.green,
            unit: '개',
          },
          {
            icon: '✏️',
            label: '오늘의 채점',
            value: exams,
            color: C.lavender,
            unit: '번',
          },
        ].map((stat) => (
          <View
            key={stat.label}
            style={[styles.stat, { backgroundColor: stat.color }]}
          >
            <Text style={styles.statIcon}>{stat.icon}</Text>
            <Text style={styles.statValue}>
              {stat.value}
              <Text style={styles.unit}> {stat.unit}</Text>
            </Text>
            <Text style={styles.statLabel}>{stat.label}</Text>
          </View>
        ))}
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="학생과 진도 보기"
          onPress={() => router.push('/students')}
          style={({ pressed }) => [
            styles.action,
            {
              backgroundColor: C.primary,
              borderBottomColor: C.primaryDeep,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Text style={styles.actionIcon}>📚</Text>
          <Text style={[styles.actionTitle, { color: 'white' }]}>
            배움친구 만나기
          </Text>
          <Text style={[styles.actionCopy, { color: '#EEF4FF' }]}>
            교재와 진도를 한눈에 →
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="시험지 사진 채점"
          onPress={() => router.push('/scan')}
          style={({ pressed }) => [
            styles.action,
            {
              backgroundColor: C.peach,
              borderBottomColor: '#F0C7B7',
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Text style={styles.actionIcon}>📸</Text>
          <Text style={styles.actionTitle}>찰칵! 채점시간</Text>
          <Text style={styles.actionCopy}>찍고, 결과를 들어요 →</Text>
        </Pressable>
      </View>
    </>
  );
}
const styles = StyleSheet.create({
  hero: {
    backgroundColor: C.sky,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: '#D5E6FA',
    padding: 18,
    overflow: 'hidden',
  },
  greeting: {
    alignSelf: 'flex-start',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'white',
    marginBottom: 7,
  },
  greetingText: { fontSize: 11, fontWeight: '700', color: C.primaryDeep },
  heroRow: { flexDirection: 'row', alignItems: 'center', minHeight: 160 },
  title: {
    fontSize: 23,
    lineHeight: 34,
    fontWeight: '900',
    color: C.ink,
    letterSpacing: -0.9,
  },
  copy: { fontSize: 12, lineHeight: 21, color: '#506687' },
  teachers: { width: '49%', height: 163, marginRight: -8 },
  tape: {
    position: 'absolute',
    top: 9,
    right: -13,
    height: 14,
    width: 88,
    backgroundColor: '#FFDC88',
    opacity: 0.8,
    transform: [{ rotate: '31deg' }],
  },
  stats: { flexDirection: 'row', gap: 9 },
  stat: {
    flex: 1,
    paddingVertical: 15,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderRadius: 24,
    gap: 6,
    borderWidth: 2,
    borderColor: 'white',
  },
  statIcon: { fontSize: 22 },
  statValue: { fontSize: 27, fontWeight: '900', color: C.ink },
  unit: { fontSize: 12, fontWeight: '700' },
  statLabel: { fontSize: 11, fontWeight: '700', color: '#53627C' },
  actions: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  action: {
    flex: 1,
    minWidth: 130,
    borderRadius: 25,
    borderBottomWidth: 5,
    padding: 17,
    gap: 10,
  },
  actionIcon: { fontSize: 27 },
  actionTitle: {
    color: C.ink,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  actionCopy: { color: '#755447', fontSize: 10, lineHeight: 16 },
});
