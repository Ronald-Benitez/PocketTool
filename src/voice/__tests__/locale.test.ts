import {
  mapSpeechError,
  resolveSpeechLocale,
  speechErrorKey,
} from '../locale';

describe('resolveSpeechLocale', () => {
  it('keeps a matching device locale and falls back by app language', () => {
    expect(resolveSpeechLocale('es', 'es-US')).toBe('es-US');
    expect(resolveSpeechLocale('es', 'es_MX')).toBe('es-MX');
    expect(resolveSpeechLocale('es', 'en-GB')).toBe('es-US');
    expect(resolveSpeechLocale('es', null)).toBe('es-US');
    expect(resolveSpeechLocale('en', 'en-GB')).toBe('en-GB');
    expect(resolveSpeechLocale('en', 'es-US')).toBe('en-US');
    expect(resolveSpeechLocale('en', null)).toBe('en-US');
  });
});

describe('mapSpeechError', () => {
  it('maps native codes to user-facing errors', () => {
    expect(mapSpeechError('not-allowed')).toBe('permission');
    expect(mapSpeechError('service-not-allowed')).toBe('unavailable');
    expect(mapSpeechError('audio-capture')).toBe('unavailable');
    expect(mapSpeechError('language-not-supported')).toBe('language');
    expect(mapSpeechError('network')).toBe('network');
    expect(mapSpeechError('no-speech')).toBe('noSpeech');
    expect(mapSpeechError('speech-timeout')).toBe('noSpeech');
    expect(mapSpeechError('busy')).toBe('busy');
    expect(mapSpeechError('too-many-requests')).toBe('busy');
    expect(mapSpeechError('aborted')).toBeNull();
  });

  it('never leaks unknown native codes', () => {
    expect(mapSpeechError('weird-native-code')).toBe('unknown');
    expect(mapSpeechError(undefined)).toBe('unknown');
  });

  it('builds typed translation keys', () => {
    expect(speechErrorKey('permission')).toBe(
      'records.capture.voiceError.permission'
    );
    expect(speechErrorKey('network')).toBe(
      'records.capture.voiceError.network'
    );
  });
});
