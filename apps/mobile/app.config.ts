import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const iosUrlScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME?.trim();

  return {
    ...config,
    name: 'BII LocalFinder',
    slug: 'bii-localfinder',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    scheme: 'biilocalfinder',
    ios: {
      ...config.ios,
      supportsTablet: true,
      bundleIdentifier: 'com.biitechnologies.localfinder',
      infoPlist: {
        ...(config.ios?.infoPlist ?? {}),
        NSLocationWhenInUseUsageDescription:
          'BII LocalFinder uses your location to show professionals and services near you. You can choose a location manually instead.',
        NSPhotoLibraryUsageDescription:
          'Choose photos to attach to a service request or provider profile.',
        NSUserNotificationAlertStyle: 'alert',
        ...(iosUrlScheme ? { CFBundleURLTypes: [{ CFBundleURLSchemes: [iosUrlScheme] }] } : {}),
      },
    },
    android: {
      ...config.android,
      package: 'com.biitechnologies.localfinder',
      adaptiveIcon: {
        foregroundImage: './assets/icon.png',
        backgroundColor: '#174D38',
      },
      permissions: [
        'ACCESS_COARSE_LOCATION',
        'ACCESS_FINE_LOCATION',
        'READ_MEDIA_IMAGES',
        'POST_NOTIFICATIONS',
        'VIBRATE',
      ],
    },
    web: {
      ...config.web,
      bundler: 'metro',
      favicon: './assets/favicon.png',
    },
    plugins: [
      'expo-router',
      [
        'expo-image-picker',
        {
          cameraPermission: 'Take a photo of the problem or the work to send it in a chat.',
          photosPermission: 'Choose photos to send in a chat, a service request or your profile.',
        },
      ],
      [
        'expo-audio',
        {
          microphonePermission: 'Record a voice message to send in a chat.',
          enableBackgroundPlayback: false,
        },
      ],
      '@react-native-google-signin/google-signin',
      [
        'expo-location',
        {
          isAndroidForegroundServiceEnabled: false,
        },
      ],
      [
        'expo-notifications',
        {
          icon: './assets/notification-icon.png',
          color: '#174D38',
        },
      ],
      [
        'expo-splash-screen',
        {
          image: './assets/splash.png',
          resizeMode: 'contain',
          backgroundColor: '#174D38',
          imageWidth: 200,
        },
      ],
      [
        'expo-font',
        {
          fonts: [
            './assets/fonts/Inter_400Regular.ttf',
            './assets/fonts/Inter_500Medium.ttf',
            './assets/fonts/Inter_600SemiBold.ttf',
            './assets/fonts/Inter_700Bold.ttf',
            './assets/fonts/Fraunces_600SemiBold.ttf',
            './assets/fonts/Fraunces_700Bold.ttf',
          ],
        },
      ],
      [
        'expo-build-properties',
        {
          android: {
            buildArchs: ['arm64-v8a', 'armeabi-v7a'],
            enableMinifyInReleaseBuilds: true,
            enableShrinkResourcesInReleaseBuilds: true,
            enablePngCrunchInReleaseBuilds: true,
            useLegacyPackaging: false,
          },
        },
      ],
    ],
    experiments: {
      typedRoutes: false,
    },
    extra: {
      ...(config.extra ?? {}),
      router: {
        ...(config.extra?.router as Record<string, unknown> | undefined),
        asyncRoutes: {
          web: true,
        },
      },
      eas: {
        projectId: 'eafe5790-d40b-48fa-b1ee-8a29ea16927a',
      },
    },
  };
};
