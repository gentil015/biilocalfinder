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
