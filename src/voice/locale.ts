import { NativeModules } from 'react-native';

import type { Language } from '@/src/lang/messages/types';

export type SpeechErrorKey =
  | 'permission'
  | 'unavailable'
  | 'noSpeech'
  | 'network'
  | 'busy'
  | 'language'
  | 'unknown';

export type SpeechErrorTranslationKey =
  | 'records.capture.voiceError.permission'
  | 'records.capture.voiceError.unavailable'
  | 'records.capture.voiceError.noSpeech'
  | 'records.capture.voiceError.network'
  | 'records.capture.voiceError.busy'
  | 'records.capture.voiceError.language'
  | 'records.capture.voiceError.unknown';

export const resolveSpeechLocale = (
  language: Language,
  deviceLocale?: string | null
): string => {
  const normalized = (deviceLocale ?? '').replace('_', '-');
  if (language === 'es') {
    return /^es-/i.test(normalized) ? normalized : 'es-US';
  }
  return /^en-/i.test(normalized) ? normalized : 'en-US';
};

export const getDeviceLocale = (): string | null => {
  const i18n = (NativeModules as { I18nManager?: { localeIdentifier?: string } })
    ?.I18nManager;
  if (typeof i18n?.localeIdentifier === 'string') return i18n.localeIdentifier;
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale ?? null;
  } catch {
    return null;
  }
};

const ERROR_MAP: Record<string, SpeechErrorKey | null> = {
  aborted: null,
  'not-allowed': 'permission',
  'service-not-allowed': 'unavailable',
  'audio-capture': 'unavailable',
  'language-not-supported': 'language',
  network: 'network',
  'no-speech': 'noSpeech',
  'speech-timeout': 'noSpeech',
  busy: 'busy',
  'too-many-requests': 'busy',
  client: 'unavailable',
  interrupted: 'unavailable',
  'bad-grammar': 'unknown',
  unknown: 'unknown',
};

/**
 * Maps native speech error codes to a small, user-facing set of messages.
 * Unknown codes fall back to `unknown` instead of leaking native text.
 */
export const mapSpeechError = (
  code?: string | null
): SpeechErrorKey | null => {
  if (!code) return 'unknown';
  if (!Object.prototype.hasOwnProperty.call(ERROR_MAP, code)) return 'unknown';
  return ERROR_MAP[code];
};

export const speechErrorKey = (
  error: SpeechErrorKey
): SpeechErrorTranslationKey =>
  `records.capture.voiceError.${error}` as SpeechErrorTranslationKey;
