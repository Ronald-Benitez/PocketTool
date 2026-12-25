import {
  getSpeechModule,
  isSpeechModuleAvailable,
  resetSpeechModuleCache,
} from '../native';

const fakeModule = {
  start: jest.fn(),
  stop: jest.fn(),
  abort: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  addListener: jest.fn(() => ({ remove: jest.fn() })),
};

describe('speech module wrapper', () => {
  afterEach(() => {
    resetSpeechModuleCache();
    jest.resetModules();
    jest.dontMock('expo-speech-recognition');
  });

  it('falls back to null when the native module cannot be loaded', () => {
    jest.doMock('expo-speech-recognition', () => {
      throw new Error('native module missing');
    });
    expect(() => getSpeechModule()).not.toThrow();
    expect(getSpeechModule()).toBeNull();
    expect(isSpeechModuleAvailable()).toBe(false);
  });

  it('returns the module when it is available and caches it', () => {
    jest.doMock('expo-speech-recognition', () => ({
      ExpoSpeechRecognitionModule: fakeModule,
    }));
    const first = getSpeechModule();
    expect(first).toBe(fakeModule);
    expect(getSpeechModule()).toBe(first);
    expect(isSpeechModuleAvailable()).toBe(true);
  });
});
