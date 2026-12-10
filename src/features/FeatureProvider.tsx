import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/src/ui/theme/ThemeProvider';

import { useFeatures } from './store';

const FEATURE_LOAD_TIMEOUT_MS = 8_000;

type FeatureProviderProps = {
  children: React.ReactNode;
};

export const FeatureProvider = ({ children }: FeatureProviderProps) => {
  const ready = useFeatures((state) => state.ready);
  const load = useFeatures((state) => state.load);
  const { colors } = useTheme();

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (active && !useFeatures.getState().ready) {
        console.warn('[features] load timeout; using defaults');
        useFeatures.setState({ ready: true });
      }
    }, FEATURE_LOAD_TIMEOUT_MS);

    void load();

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [load]);

  if (!ready) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator size='large' color={colors.primary} />
      </View>
    );
  }

  return <>{children}</>;
};
