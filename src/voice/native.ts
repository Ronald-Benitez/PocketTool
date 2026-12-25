import type { ExpoSpeechRecognitionOptions } from 'expo-speech-recognition';

export type SpeechSubscription = {
  remove: () => void;
};

export type SpeechModule = {
  start: (options: ExpoSpeechRecognitionOptions) => void;
  stop: () => void;
  abort: () => void;
  requestPermissionsAsync: () => Promise<{
    granted: boolean;
    canAskAgain?: boolean;
  }>;
  supportsOnDeviceRecognition?: () => boolean;
  addListener: (
    eventName: string,
    listener: (event: unknown) => void
  ) => SpeechSubscription;
};

let cached: SpeechModule | null | undefined;

/**
 * Loads the native speech module lazily so Expo Go, web-less tests or a build
 * without the native module keep working with the text input only.
 */
export const getSpeechModule = (): SpeechModule | null => {
  if (cached !== undefined) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded = require('expo-speech-recognition') as {
      ExpoSpeechRecognitionModule?: SpeechModule;
    };
    cached = loaded.ExpoSpeechRecognitionModule ?? null;
  } catch {
    cached = null;
  }
  return cached;
};

export const isSpeechModuleAvailable = (): boolean => getSpeechModule() != null;

export const resetSpeechModuleCache = (): void => {
  cached = undefined;
};
