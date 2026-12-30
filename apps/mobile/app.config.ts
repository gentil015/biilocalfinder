import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  // Android gets alerts through Google Firebase, which needs its file. It is
  // saved in Expo as the file variable GOOGLE_SERVICES_JSON.
  const firebaseFile = process.env.GOOGLE_SERVICES_JSON?.trim();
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
      ...(firebaseFile ? { googleServicesFile: firebaseFile } : {}),
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        monochromeImage: './assets/monochrome-icon.png',
        backgroundColor: '#17181A',
      },
      permissions: [
        'ACCESS_COARSE_LOCATION',
        'ACCESS_FINE_LOCATION',
        'POST_NOTIFICATIONS',
        'VIBRATE',
      ],
      // People pick photos one by one with the phone's own picker, which needs no
      // permission. Google Play refuses apps that ask for all photos without need.
      blockedPermissions: [
        'android.permission.READ_MEDIA_IMAGES',
        'android.permission.READ_MEDIA_VIDEO',
        'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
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
          microphonePermission: 'Record a voice message for a chat, or speak instead of typing.',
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
          color: '#17181A',
          defaultChannel: 'jobs',
        },
      ],
      [
        'expo-splash-screen',
        {
          image: './assets/splash.png',
          resizeMode: 'contain',
          backgroundColor: '#FFFFFF',
          imageWidth: 200,
        },
      ],
      [
        'expo-font',
        {
          fonts: [
            './assets/fonts/InstrumentSans_400Regular.ttf',
            './assets/fonts/InstrumentSans_500Medium.ttf',
            './assets/fonts/InstrumentSans_600SemiBold.ttf',
            './assets/fonts/InstrumentSans_700Bold.ttf',
            './assets/fonts/BricolageGrotesque_600SemiBold.ttf',
            './assets/fonts/BricolageGrotesque_700Bold.ttf',
            './assets/fonts/BricolageGrotesque_800ExtraBold.ttf',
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
