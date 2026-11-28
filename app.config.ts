import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: '더배움터',
  icon: './assets/brand/deobaemteo-icon.png',
  slug: 'academy-mate',
  owner: 'samuelahn',
  extra: { eas: { projectId: 'ad1f1383-2cb8-4dea-af2b-6cf3995094f7' } },
  version: '1.0.1',
  scheme: 'academymate',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  android: {
    versionCode: 2,
    icon: './assets/brand/deobaemteo-icon.png',
    adaptiveIcon: {
      foregroundImage: './assets/brand/deobaemteo-icon.png',
      backgroundColor: '#FFF8EE',
    },
    package: 'com.academymate.personal',
    permissions: ['android.permission.CAMERA'],
  },
  ios: {
    bundleIdentifier: 'com.academymate.personal',
    icon: './assets/brand/deobaemteo-icon.png',
  },
  web: { output: 'server', favicon: './assets/brand/deobaemteo-icon.png' },
  plugins: [
    [
      'expo-splash-screen',
      {
        backgroundColor: '#FFF8EE',
        image: './assets/brand/deobaemteo-icon.png',
        imageWidth: 160,
        resizeMode: 'contain',
      },
    ],
    [
      'expo-router',
      process.env.EXPO_PUBLIC_API_URL
        ? { origin: process.env.EXPO_PUBLIC_API_URL }
        : {},
    ],
    [
      'expo-camera',
      {
        cameraPermission: '시험지를 촬영하여 채점합니다.',
        recordAudioAndroid: false,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: '채점할 시험지를 선택합니다.',
        microphonePermission: false,
      },
    ],
    'expo-secure-store',
    'expo-sqlite',
    './scripts/with-windows-cmake.cjs',
  ],
  experiments: { typedRoutes: true },
};
export default config;
