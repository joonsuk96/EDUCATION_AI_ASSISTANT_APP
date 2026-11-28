import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Speech from 'expo-speech';
import { useStore } from '@/data/context';
import { defaultSettings, loadSettings, saveSettings } from '@/data/settings';
import { pickBackup, shareBackup } from '@/data/backup';
import {
  makeBackup,
  prepareRestore,
  readBackup,
  type Backup,
} from '@/data/backup-service';
import {
  Btn,
  Card,
  Chip,
  Field,
  notify,
  Screen,
  Sheet,
  ui,
  useTask,
} from '@/components/ui';
export default function SettingsScreen() {
  const { state, commit } = useStore(),
    task = useTask(),
    [token, setToken] = useState(''),
    [muted, setMuted] = useState(false),
    [loaded, setLoaded] = useState(false),
    [settingsError, setSettingsError] = useState(''),
    [restore, setRestore] = useState<Backup | null>(null);
  useEffect(() => {
    loadSettings()
      .then((s) => {
        setToken(s.token);
        setMuted(s.muted);
        setLoaded(true);
      })
      .catch(() =>
        setSettingsError('설정을 불러오지 못했어요. 앱을 다시 열어 주세요.'),
      );
  }, []);
  return (
    <Screen
      title="설정과 백업"
      action={
        <Btn title="뒤로" small secondary onPress={() => router.back()} />
      }
    >
      <Card>
        <Text style={ui.h2}>채점 서비스 연결</Text>
        <Text style={ui.muted}>
          학생·진도·포인트는 이 기기에 저장돼요. AI 채점만 서버와 인터넷 연결이
          필요합니다.
        </Text>
        <Text style={ui.muted}>
          서버는 앱에서 자동으로 연결해요. 처음 한 번 접속 토큰을 입력하고
          저장해 주세요.
        </Text>
        <Field
          label="개인 접속 토큰"
          placeholder="서버에 설정한 접속 토큰"
          value={token}
          onChangeText={setToken}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          maxLength={500}
        />
        <Text style={ui.muted}>
          접속 토큰은 Android의 보안 저장소에 보관합니다. OpenAI API 키는 앱에
          입력하지 않습니다.
        </Text>
        {settingsError ? <Text style={ui.error}>{settingsError}</Text> : null}
        <View style={ui.row}>
          <Chip
            label={muted ? '자동 음성 꺼짐' : '자동 음성 켜짐'}
            selected={!muted}
            onPress={() => setMuted((x) => !x)}
          />
          <Btn
            title="음성 테스트"
            small
            secondary
            onPress={() => {
              Speech.speak('모두 맞았습니다.', {
                language: 'ko-KR',
                onError: () => notify('한국어 음성 엔진을 확인해 주세요.'),
              });
            }}
          />
        </View>
        <Btn
          title="설정 저장"
          disabled={!loaded || task.busy}
          onPress={() =>
            void task.run(async () => {
              if (token && token.trim().length < 32)
                throw new Error('접속 토큰은 32자 이상이어야 해요.');
              await saveSettings({
                url: defaultSettings.url,
                token: token.trim(),
                muted,
              });
              if (muted) await Speech.stop();
              notify('설정을 저장했어요.');
            })
          }
        />
      </Card>
      <Card>
        <Text style={ui.h2}>데이터 백업·복원</Text>
        <Text style={ui.body}>
          학생 {state.students.length}명 · 교재 {state.books.length}권 · 채점{' '}
          {state.exams.length}건
        </Text>
        <Text style={ui.muted}>
          백업에는 학생 정보·진도·시험지 사진·채점 이력·포인트·상품이
          포함됩니다. 접속 토큰은 포함하지 않습니다. 백업 파일은 안전한 개인
          저장 위치에 보관하세요.
        </Text>
        <Btn
          title="전체 백업 파일 내보내기"
          disabled={task.busy}
          onPress={() =>
            void task.run(async () => {
              await shareBackup(await makeBackup(state));
            })
          }
        />
        <Btn
          title="백업 파일에서 복원"
          secondary
          disabled={task.busy}
          onPress={() =>
            void task.run(async () => {
              const json = await pickBackup();
              if (!json) return;
              setRestore(readBackup(json));
            })
          }
        />
      </Card>
      <Sheet
        title="백업 복원 확인"
        visible={!!restore}
        onClose={() => setRestore(null)}
      >
        <Text style={ui.body}>
          학생 {restore?.data.students.length}명 · 교재{' '}
          {restore?.data.books.length}권 · 채점 {restore?.data.exams.length}건
        </Text>
        <Text style={ui.error}>
          현재 데이터 전체를 교체합니다. 필요하면 먼저 현재 데이터를 백업하세요.
        </Text>
        <Btn
          title="현재 데이터를 교체하고 복원"
          danger
          disabled={task.busy || !restore}
          onPress={() =>
            void task.run(async () => {
              if (!restore) return;
              const prepared = await prepareRestore(restore);
              try {
                await commit(() => prepared.state);
              } catch (e) {
                prepared.cleanup();
                throw e;
              }
              setRestore(null);
              notify('백업을 복원했어요.');
              router.replace('/');
            })
          }
        />
      </Sheet>
      <Text style={ui.muted}>
        더배움터 1.0.1 · 함께 배우고, 함께 자라는 곳{'\n'}AI 판정은 수정할 수
        있습니다. 확정된 채점과 재채점 이력은 학생 기록에서 확인하세요.
      </Text>
    </Screen>
  );
}
