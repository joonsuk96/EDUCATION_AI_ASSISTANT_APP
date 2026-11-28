import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { brand } from '@/constants/brand';
import { C } from './ui';

// The illustrated intro is a React screen, not a reason to hold native drawing.
// Release on root layout as well as mount, including Fast Refresh sessions.
function releaseNativeSplash() {
  if (Platform.OS === 'web') return;
  try {
    SplashScreen.hide();
  } catch {
    // A missing/already detached native splash must never block the classroom.
  }
}

export function WelcomeGate({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(true);
  const dismiss = useCallback(() => setVisible(false), []);
  useEffect(() => {
    releaseNativeSplash();
    // Do not depend on image events or a native animation completion callback.
    const deadline = setTimeout(dismiss, 3500);
    return () => clearTimeout(deadline);
  }, [dismiss]);
  return (
    <View
      collapsable={false}
      onLayout={releaseNativeSplash}
      style={{ flex: 1, backgroundColor: C.bg }}
    >
      <View
        style={{ flex: 1 }}
        accessibilityElementsHidden={visible}
        importantForAccessibility={visible ? 'no-hide-descendants' : 'auto'}
      >
        {children}
      </View>
      {visible && <WelcomeIntro onDone={dismiss} />}
    </View>
  );
}
function WelcomeIntro({ onDone }: { onDone: () => void }) {
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);
  const [float] = useState(() => new Animated.Value(0)),
    [opacity] = useState(() => new Animated.Value(1)),
    closing = useRef(false);
  const finish = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    releaseNativeSplash();
    Animated.timing(opacity, {
      toValue: 0,
      duration: reducedMotion ? 0 : 240,
      useNativeDriver: Platform.OS !== 'web',
    }).start(({ finished }) => {
      if (finished) onDone();
    });
  }, [onDone, opacity, reducedMotion]);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) setReducedMotion(value);
      })
      .catch(() => {
        if (active) setReducedMotion(true);
      });
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReducedMotion,
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  useEffect(() => {
    const timeout = setTimeout(finish, 2500);
    return () => clearTimeout(timeout);
  }, [finish]);
  useEffect(() => {
    if (reducedMotion !== false) return;
    const motion = Animated.loop(
      Animated.sequence([
        Animated.timing(float, {
          toValue: 1,
          duration: 1250,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== 'web',
          isInteraction: false,
        }),
        Animated.timing(float, {
          toValue: 0,
          duration: 1250,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== 'web',
          isInteraction: false,
        }),
      ]),
    );
    motion.start();
    return () => {
      motion.stop();
      float.setValue(0);
    };
  }, [float, reducedMotion]);
  return (
    <Animated.View
      accessibilityViewIsModal
      importantForAccessibility="yes"
      style={[styles.overlay, { opacity }]}
    >
      <SafeAreaView style={styles.safe}>
        <View
          pointerEvents="none"
          style={[
            styles.circle,
            {
              width: 210,
              height: 210,
              top: -60,
              right: -90,
              backgroundColor: C.sky,
            },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.circle,
            {
              width: 170,
              height: 170,
              bottom: 80,
              left: -105,
              backgroundColor: C.peach,
            },
          ]}
        />
        <ScrollView
          style={{ width: '100%' }}
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 20,
          }}
        >
          <View style={styles.content}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                선생님들과 함께하는 즐거운 배움
              </Text>
            </View>
            <Text style={styles.title}>
              {brand.name}
              <Text style={{ color: '#D99025' }}> ✦</Text>
            </Text>
            <Text style={styles.subtitle}>{brand.tagline}</Text>
            <View style={{ width: '100%', marginVertical: 30 }}>
              <Animated.Text
                accessible={false}
                style={[
                  styles.spark,
                  {
                    left: '8%',
                    top: -6,
                    opacity: float.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.5, 1],
                    }),
                  },
                ]}
              >
                ✦
              </Animated.Text>
              <Animated.Image
                source={brand.teachers}
                accessibilityLabel="원장님과 세 분의 선생님이 웃으며 함께 책을 보는 환영 일러스트"
                resizeMode="contain"
                style={{
                  width: '100%',
                  height: 220,
                  transform: [
                    {
                      translateY: float.interpolate({
                        inputRange: [0, 1],
                        outputRange: [3, -5],
                      }),
                    },
                  ],
                }}
              />
            </View>
            <View style={styles.message}>
              <Image source={brand.icon} style={styles.smallIcon} />
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={styles.messageTitle}>오늘도 한 뼘 더 자라요!</Text>
                <Text style={styles.messageBody}>
                  작은 노력도 놓치지 않고,{'\n'}따뜻한 칭찬으로 함께할게요.
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="환영 화면 건너뛰기"
              onPress={finish}
              style={styles.skip}
            >
              <Text style={styles.skipText}>교실로 들어가기 →</Text>
            </Pressable>
          </View>
          <Text style={styles.footer}>매일의 배움에, 반짝이는 응원을</Text>
        </ScrollView>
      </SafeAreaView>
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    backgroundColor: C.bg,
  },
  safe: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  circle: { position: 'absolute', borderRadius: 180 },
  content: { width: '100%', maxWidth: 560, padding: 22, alignItems: 'center' },
  badge: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 22,
    backgroundColor: C.sky,
    marginBottom: 18,
  },
  badgeText: { fontSize: 12, color: C.primaryDeep, fontWeight: '700' },
  title: {
    fontSize: 43,
    lineHeight: 58,
    color: C.ink,
    fontWeight: '900',
    letterSpacing: -1.6,
  },
  subtitle: { fontSize: 15, color: C.muted, marginTop: 7 },
  spark: { position: 'absolute', color: '#E5AC35', fontSize: 33 },
  message: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    borderRadius: 25,
    padding: 16,
    width: '100%',
    backgroundColor: 'white',
    borderWidth: 2,
    borderColor: C.line,
  },
  smallIcon: { width: 63, height: 63, borderRadius: 22 },
  messageTitle: { fontSize: 16, color: C.ink, fontWeight: '800' },
  messageBody: { fontSize: 12, lineHeight: 20, color: C.muted },
  skip: { padding: 16, marginTop: 11 },
  skipText: { color: C.primaryDeep, fontSize: 13, fontWeight: '700' },
  footer: { marginBottom: 12, color: C.muted, fontSize: 11 },
});
