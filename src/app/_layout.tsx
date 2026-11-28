import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StoreProvider, useStore } from '@/data/context';
import { Btn, Loading, Screen, Sheet, ui, useTask } from '@/components/ui';
import { Text } from 'react-native';
import { useState } from 'react';
import { pickBackup } from '@/data/backup';
import { prepareRestore, readBackup, type Backup } from '@/data/backup-service';
import { WelcomeGate } from '@/components/welcome-intro';
function Routes() {
  const { ready, error, retry } = useStore();
  if (!ready)
    return (
      <Screen title="더배움터">
        {error ? (
          <>
            <Text style={ui.error}>{error}</Text>
            <Btn title="다시 불러오기" onPress={retry} />
            <Recovery />
          </>
        ) : (
          <Loading />
        )}
      </Screen>
    );
  return <Stack screenOptions={{ headerShown: false }} />;
}
export default function Layout() {
  return (
    <StoreProvider>
      <StatusBar style="dark" />
      <WelcomeGate>
        <Routes />
      </WelcomeGate>
    </StoreProvider>
  );
}
function Recovery() {
  const { recover } = useStore(),
    task = useTask(),
    [backup, setBackup] = useState<Backup | null>(null);
  return (
    <>
      <Btn
        title="백업으로 복구"
        secondary
        disabled={task.busy}
        onPress={() =>
          void task.run(async () => {
            const json = await pickBackup();
            if (json) setBackup(readBackup(json));
          })
        }
      />
      <Sheet
        title="백업으로 데이터 복구"
        visible={!!backup}
        onClose={() => setBackup(null)}
      >
        <Text style={ui.error}>
          기존 저장 데이터를 선택한 백업으로 교체합니다.
        </Text>
        <Text style={ui.body}>
          학생 {backup?.data.students.length}명 · 채점{' '}
          {backup?.data.exams.length}건
        </Text>
        <Btn
          title="이 백업으로 교체·복구"
          danger
          disabled={task.busy}
          onPress={() =>
            void task.run(async () => {
              if (!backup) return;
              const prepared = await prepareRestore(backup);
              try {
                await recover(prepared.state);
              } catch (e) {
                prepared.cleanup();
                throw e;
              }
            })
          }
        />
      </Sheet>
    </>
  );
}
