import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  Linking,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { randomUUID } from 'expo-crypto';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useStore } from '@/data/context';
import { keepPhoto, removePhoto } from '@/data/photos';
import {
  assert,
  gradeScore,
  matchIdentity,
  speechSummary,
  type Grade,
} from '@/domain/model';
import { MAX_EXAM_PHOTOS } from '@/domain/grading-limits';
import {
  Btn,
  C,
  Card,
  Chip,
  confirmAction,
  Empty,
  notify,
  Picker,
  Screen,
  ui,
} from '@/components/ui';
import { gradePhotos } from './client';
import { speakGrade } from './speech';

type Page = { id: string; uri: string; capturedAt: string };
type Result = {
  id: string;
  attemptId: string;
  grade: Grade;
  pages: Page[];
  studentId: string | null;
};
export default function ScanScreen() {
  const params = useLocalSearchParams<{ studentId?: string }>();
  return (
    <ScanSession
      key={params.studentId || ''}
      initialStudent={params.studentId || null}
    />
  );
}
function ScanSession({ initialStudent }: { initialStudent: string | null }) {
  const { state, commit } = useStore(),
    focused = useIsFocused();
  const [studentId, setStudentId] = useState(initialStudent),
    [multiple, setMultiple] = useState(false);
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null),
    [cameraReady, setCameraReady] = useState(false);
  const [pages, setPages] = useState<Page[]>([]),
    [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false),
    [phase, setPhase] = useState(''),
    [error, setError] = useState(''),
    [grading, setGrading] = useState(false);
  const lock = useRef(false),
    alive = useRef(true),
    controller = useRef<AbortController | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      controller.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!focused) return;
    const refresh = () => {
      void getPermission().catch(() =>
        setError('카메라 권한을 확인하지 못했어요.'),
      );
    };
    refresh();
    const subscription = AppState.addEventListener('change', (value) => {
      if (value === 'active') refresh();
    });
    return () => {
      subscription.remove();
      setCameraReady(false);
    };
  }, [focused, getPermission]);
  async function perform(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      if (alive.current)
        setError(
          e instanceof Error && e.name !== 'AbortError'
            ? e.message
            : '채점을 중단했거나 시간이 초과됐어요. 사진은 그대로 있으니 다시 시도해 주세요.',
        );
    } finally {
      lock.current = false;
      if (alive.current) {
        setBusy(false);
        setPhase('');
      }
    }
  }
  async function prepare(
    uri: string,
    width: number,
    height: number,
  ): Promise<Page> {
    const context = ImageManipulator.manipulate(uri);
    if (Math.max(width, height) > 2000)
      context.resize(width >= height ? { width: 2000 } : { height: 2000 });
    const rendered = await context.renderAsync();
    const image = await rendered.saveAsync({
      format: SaveFormat.JPEG,
      compress: 0.8,
    });
    return {
      id: randomUUID(),
      uri: image.uri,
      capturedAt: new Date().toISOString(),
    };
  }
  async function saveResult(value: Result) {
    if (state.exams.some((exam) => exam.id === value.id)) {
      if (alive.current)
        router.replace({ pathname: '/exam/[id]', params: { id: value.id } });
      return;
    }
    setPhase('결과와 사진 저장 중');
    const saved: string[] = [];
    try {
      for (let i = 0; i < value.pages.length; i++)
        saved.push(await keepPhoto(value.pages[i].uri, `${value.id}-${i + 1}`));
      await commit((s) => {
        if (s.exams.some((exam) => exam.id === value.id)) return s;
        const match = matchIdentity(
          s,
          value.grade,
          value.studentId || undefined,
        );
        if (value.studentId)
          assert(
            s.students.some((student) => student.id === value.studentId),
            '선택한 학생이 삭제됐어요. 학생을 다시 선택한 뒤 채점해 주세요.',
          );
        return {
          ...s,
          exams: [
            {
              id: value.id,
              studentId: value.studentId || match.studentId,
              bookId: null,
              bookLabel:
                `${value.grade.bookTitle} ${value.grade.bookEdition}`.trim(),
              identityNotice: match.warning,
              photoUri: saved[0],
              photoUris: saved,
              capturedAt: value.pages[0].capturedAt,
              attempts: [
                {
                  id: value.attemptId,
                  createdAt: new Date().toISOString(),
                  source: 'ai',
                  grade: value.grade,
                },
              ],
              finalAttemptId: value.attemptId,
            },
            ...s.exams,
          ],
        };
      });
    } catch (e) {
      saved.forEach((uri) => {
        try {
          removePhoto(uri);
        } catch {}
      });
      throw e;
    }
    if (alive.current) {
      setResult(null);
      setPages([]);
      setCameraReady(false);
      router.push({ pathname: '/exam/[id]', params: { id: value.id } });
    }
  }
  async function analyze(selected: Page[]) {
    if (!selected.length) throw new Error('시험지를 먼저 촬영해 주세요.');
    setPhase(`${selected.length}장 전체를 읽고 채점하고 있어요`);
    setGrading(true);
    setCameraReady(false);
    const abort = new AbortController();
    controller.current = abort;
    const timer = setTimeout(() => abort.abort(), 200000);
    try {
      const grade = await gradePhotos(
        selected.map((page) => page.uri),
        abort.signal,
      );
      if (!alive.current) return;
      const value: Result = {
        id: randomUUID(),
        attemptId: randomUUID(),
        grade,
        pages: selected,
        studentId,
      };
      setResult(value);
      setGrading(false);
      void speakGrade(grade, false, () =>
        notify('한국어 음성 설정을 확인해 주세요.'),
      ).catch(() =>
        notify('음성 안내를 재생하지 못했어요. 결과는 화면에 표시됩니다.'),
      );
      await saveResult(value);
    } finally {
      clearTimeout(timer);
      controller.current = null;
      if (alive.current) setGrading(false);
    }
  }
  async function addCapture() {
    await perform(async () => {
      if (pages.length >= MAX_EXAM_PHOTOS)
        throw new Error(
          `한 시험은 최대 ${MAX_EXAM_PHOTOS}장까지 촬영할 수 있어요.`,
        );
      setPhase('사진 준비 중');
      const image = await camera.current?.takePictureAsync({
        quality: 1,
        shutterSound: true,
      });
      if (!image) throw new Error('사진을 촬영하지 못했어요.');
      const page = await prepare(image.uri, image.width, image.height);
      if (!alive.current) return;
      const next = [...pages, page];
      setPages(next);
      setResult(null);
      if (!multiple) await analyze(next);
    });
  }
  async function gallery() {
    await perform(async () => {
      const selection = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
        allowsMultipleSelection: multiple,
        selectionLimit: multiple ? MAX_EXAM_PHOTOS - pages.length : 1,
      });
      if (selection.canceled) return;
      if (pages.length + selection.assets.length > MAX_EXAM_PHOTOS)
        throw new Error(
          `사진은 최대 ${MAX_EXAM_PHOTOS}장까지 선택할 수 있어요.`,
        );
      setPhase('사진 준비 중');
      const added = [];
      for (const asset of selection.assets)
        added.push(await prepare(asset.uri, asset.width, asset.height));
      if (!alive.current) return;
      const next = multiple ? [...pages, ...added] : added;
      setPages(next);
      setResult(null);
      if (!multiple) await analyze(next);
    });
  }
  function reset() {
    const clear = () => {
      setPages([]);
      setResult(null);
      setError('');
      setCameraReady(false);
    };
    if (pages.length)
      confirmAction(
        '아직 저장하지 않은 촬영 사진을 비우고 새 시험을 시작할까요?',
        clear,
      );
    else clear();
  }
  const showCamera =
    focused && !result && (multiple || !pages.length) && !grading;
  return (
    <Screen
      title="찰칵! 채점시간"
      subtitle="학생을 고르고, 시험지를 찍어 주세요"
      action={
        <Btn
          title="설정"
          small
          secondary
          onPress={() => router.push('/settings')}
        />
      }
    >
      <Card>
        <Picker
          label="학생"
          disabled={busy}
          value={studentId}
          options={state.students.map((s) => ({ id: s.id, label: s.name }))}
          onChange={(id) => {
            setStudentId(id);
            setResult((value) => (value ? { ...value, studentId: id } : value));
          }}
          empty="사진 속 이름으로 자동 연결"
        />
        <View style={ui.row}>
          <Chip
            label="단면 · 1장"
            selected={!multiple}
            onPress={() => {
              if (!busy && !pages.length) setMultiple(false);
            }}
          />
          <Chip
            label="양면 · 여러 장"
            selected={multiple}
            onPress={() => {
              if (!busy && !pages.length) setMultiple(true);
            }}
          />
        </View>
        <Text style={ui.muted}>
          {multiple
            ? `앞·뒷면을 순서대로 찍어 모은 뒤 ‘촬영 완료’를 눌러요. 최대 ${MAX_EXAM_PHOTOS}장까지 함께 채점해요.`
            : '한 장을 찍으면 바로 채점하고 결과를 읽어드려요.'}
        </Text>
      </Card>
      {!state.students.length && (
        <Empty
          title="학생 없이도 채점할 수 있어요"
          description="사진 속 이름이 등록된 학생과 일치하면 자동 연결해요. 연결하지 못한 기록은 나중에 학생을 선택할 수 있어요."
        />
      )}
      {showCamera ? (
        permission?.granted ? (
          <View
            style={{
              height: 320,
              borderRadius: 24,
              overflow: 'hidden',
              backgroundColor: C.ink,
            }}
          >
            <CameraView
              ref={camera}
              style={{ flex: 1 }}
              facing="back"
              mode="picture"
              onCameraReady={() => setCameraReady(true)}
              onMountError={() => {
                setCameraReady(false);
                setError(
                  '카메라를 열지 못했어요. 갤러리 사진을 사용하거나 카메라 권한을 확인해 주세요.',
                );
              }}
            />
          </View>
        ) : (
          <Card>
            <Text style={ui.h2}>카메라를 열어 주세요</Text>
            <Text style={ui.muted}>
              문제와 답이 선명하게 나오도록 촬영하세요. 완료 후 사진을 AI 채점
              서버로 보냅니다.
            </Text>
            <Btn
              title={
                permission?.canAskAgain === false
                  ? '설정에서 카메라 허용'
                  : '카메라 권한 허용'
              }
              onPress={() =>
                void perform(async () => {
                  if (permission?.canAskAgain === false)
                    await Linking.openSettings();
                  else await requestPermission();
                })
              }
            />
          </Card>
        )
      ) : !multiple && pages[0] ? (
        <Image
          source={{ uri: pages[0].uri }}
          resizeMode="contain"
          style={{
            height: 300,
            width: '100%',
            borderRadius: 24,
            backgroundColor: C.sky,
          }}
        />
      ) : null}
      {multiple && pages.length > 0 && (
        <Card>
          <Text style={ui.h2}>모은 사진 {pages.length}장</Text>
          <ScrollView horizontal contentContainerStyle={{ gap: 12 }}>
            {pages.map((page, index) => (
              <View key={page.id} style={{ width: 140, gap: 8 }}>
                <Image
                  source={{ uri: page.uri }}
                  resizeMode="contain"
                  style={{
                    width: 140,
                    height: 170,
                    borderRadius: 16,
                    backgroundColor: C.sky,
                  }}
                />
                <Text style={ui.label}>{index + 1}쪽</Text>
                <Btn
                  title="이 사진 삭제"
                  small
                  secondary
                  disabled={busy || !!result}
                  onPress={() =>
                    setPages((xs) => xs.filter((x) => x.id !== page.id))
                  }
                />
                {index > 0 && (
                  <Btn
                    title="앞으로 이동"
                    small
                    secondary
                    disabled={busy || !!result}
                    onPress={() =>
                      setPages((xs) => {
                        const next = [...xs];
                        [next[index - 1], next[index]] = [
                          next[index],
                          next[index - 1],
                        ];
                        return next;
                      })
                    }
                  />
                )}
              </View>
            ))}
          </ScrollView>
        </Card>
      )}
      {busy ? (
        <Card>
          <ActivityIndicator color={C.ink} />
          <Text style={ui.body}>{phase || '처리 중…'}</Text>
          {grading && (
            <Btn
              title="채점 중단"
              secondary
              onPress={() => controller.current?.abort()}
            />
          )}
        </Card>
      ) : result ? (
        <Card>
          <Text style={ui.title}>{gradeScore(result.grade).label}</Text>
          <Text style={ui.body}>{speechSummary(result.grade)}</Text>
          <Btn
            title="이 결과 저장 다시 시도"
            onPress={() => void perform(() => saveResult(result))}
          />
          <Btn title="새 시험 시작" secondary onPress={reset} />
        </Card>
      ) : (
        <>
          {(multiple || !pages.length) && (
            <Btn
              title={multiple ? '📸 사진 추가 촬영' : '📸 찍고 바로 채점'}
              disabled={
                !permission?.granted ||
                !cameraReady ||
                pages.length >= MAX_EXAM_PHOTOS
              }
              onPress={() => void addCapture()}
            />
          )}
          <View style={ui.row}>
            <Btn
              title="갤러리에서 선택"
              secondary
              disabled={pages.length >= MAX_EXAM_PHOTOS}
              onPress={() => void gallery()}
            />
            {pages.length > 0 && (
              <Btn title="새 시험 시작" small secondary onPress={reset} />
            )}
          </View>
          {pages.length > 0 && (
            <Btn
              title={
                multiple
                  ? `촬영 완료 · ${pages.length}장 한 번에 채점`
                  : '이 사진 다시 채점'
              }
              onPress={() => void perform(() => analyze(pages))}
            />
          )}
        </>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={ui.error}>
          {error}
        </Text>
      )}
      <Text style={ui.muted}>
        한국어 뜻은 올바른 뜻 하나면 정답이에요. 읽기 어려운 글씨와 확인이
        필요한 문항은 구분해서 안내해요.
      </Text>
    </Screen>
  );
}
