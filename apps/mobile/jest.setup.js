/* eslint-disable no-undef */

if (typeof globalThis.__DEV__ === 'undefined') {
  globalThis.__DEV__ = true;
}

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(() => Promise.resolve(null)),
    setItem: jest.fn(() => Promise.resolve()),
    removeItem: jest.fn(() => Promise.resolve()),
    clear: jest.fn(() => Promise.resolve()),
    getAllKeys: jest.fn(() => Promise.resolve([])),
    multiGet: jest.fn(() => Promise.resolve([])),
    multiSet: jest.fn(() => Promise.resolve()),
    multiRemove: jest.fn(() => Promise.resolve()),
  },
}));

// The icon package ships ES modules only; screens under test just need something
// that renders nothing in their place. (`then` must stay undefined, or awaiting
// the module waits forever.)
jest.mock('@/src/components/icons', () => {
  const Icon = () => null;
  return new Proxy(
    { __esModule: true },
    { get: (target, name) => (name in target ? target[name] : typeof name === 'string' && /^[A-Z]/.test(name) ? Icon : undefined) },
  );
});

// No microphone or speaker in tests.
jest.mock('expo-audio', () => ({
  requestRecordingPermissionsAsync: jest.fn(() => Promise.resolve({ granted: false })),
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
  useAudioRecorder: () => ({ prepareToRecordAsync: jest.fn(), record: jest.fn(), stop: jest.fn(), uri: null }),
  useAudioPlayer: () => ({ play: jest.fn(), pause: jest.fn(), seekTo: jest.fn() }),
  useAudioPlayerStatus: () => ({ playing: false, duration: 0, currentTime: 0 }),
}));
jest.mock('@/src/services/api/endpoints/voice', () => ({ voiceApi: { enabled: jest.fn(() => Promise.resolve(false)), toText: jest.fn() } }));
