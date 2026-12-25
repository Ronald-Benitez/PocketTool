import { useCallback, useEffect, useRef, useState } from 'react';

import type { Language } from '@/src/lang/messages/types';

import {
  getDeviceLocale,
  mapSpeechError,
  resolveSpeechLocale,
  type SpeechErrorKey,
} from './locale';
import { getSpeechModule } from './native';

export type UseSpeechRecognitionOptions = {
  language: Language;
  contextualStrings?: string[];
  onTranscript: (transcript: string, isFinal: boolean) => void;
  onError?: (error: SpeechErrorKey) => void;
};

type SpeechResultEvent = {
  isFinal?: boolean;
  results?: { transcript?: string }[];
};

type SpeechErrorEvent = {
  error?: string;
};

const MAX_CONTEXTUAL_STRINGS = 30;

const cleanContextualStrings = (values: string[]): string[] => {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push(trimmed);
    if (clean.length >= MAX_CONTEXTUAL_STRINGS) break;
  }
  return clean;
};

export const useSpeechRecognition = ({
  language,
  contextualStrings = [],
  onTranscript,
  onError,
}: UseSpeechRecognitionOptions) => {
  const module = getSpeechModule();
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<SpeechErrorKey | null>(null);
  const transcriptRef = useRef(onTranscript);
  const errorRef = useRef(onError);
  const contextualRef = useRef(contextualStrings);
  transcriptRef.current = onTranscript;
  errorRef.current = onError;
  contextualRef.current = contextualStrings;

  useEffect(() => {
    if (!module?.addListener) return;

    const resultSubscription = module.addListener('result', (raw) => {
      const event = raw as SpeechResultEvent;
      const transcript = event?.results?.[0]?.transcript ?? '';
      if (!transcript) return;
      transcriptRef.current(transcript, Boolean(event.isFinal));
    });

    const errorSubscription = module.addListener('error', (raw) => {
      const event = raw as SpeechErrorEvent;
      const mapped = mapSpeechError(event?.error);
      setListening(false);
      if (!mapped) return;
      setError(mapped);
      errorRef.current?.(mapped);
    });

    const endSubscription = module.addListener('end', () => {
      setListening(false);
    });

    return () => {
      resultSubscription.remove();
      errorSubscription.remove();
      endSubscription.remove();
    };
  }, [module]);

  const start = useCallback(async (): Promise<boolean> => {
    if (!module) {
      setError('unavailable');
      errorRef.current?.('unavailable');
      return false;
    }
    setError(null);
    try {
      const permission = await module.requestPermissionsAsync();
      if (!permission.granted) {
        setError('permission');
        errorRef.current?.('permission');
        return false;
      }
      const onDevice = module.supportsOnDeviceRecognition?.() ?? false;
      module.start({
        lang: resolveSpeechLocale(language, getDeviceLocale()),
        interimResults: true,
        continuous: false,
        maxAlternatives: 5,
        requiresOnDeviceRecognition: onDevice,
        contextualStrings: cleanContextualStrings(contextualRef.current),
        addsPunctuation: false,
        iosTaskHint: 'dictation',
        recordingOptions: { persist: false },
      });
      setListening(true);
      return true;
    } catch {
      setError('unavailable');
      errorRef.current?.('unavailable');
      return false;
    }
  }, [language, module]);

  const stop = useCallback(() => {
    try {
      module?.stop();
    } catch {
      setListening(false);
    }
  }, [module]);

  const abort = useCallback(() => {
    try {
      module?.abort();
    } catch {
      // ignore: the module may already be stopped
    }
    setListening(false);
  }, [module]);

  const clearError = useCallback(() => setError(null), []);

  useEffect(
    () => () => {
      try {
        module?.abort();
      } catch {
        // ignore cleanup errors
      }
    },
    [module]
  );

  return {
    available: module != null,
    listening,
    error,
    start,
    stop,
    abort,
    clearError,
  };
};
