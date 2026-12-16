import React from 'react';
import { Tabs, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';

import { ContextSelector } from '@/src/components/bags/ContextSelector';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

export interface StackBaseProps {
  children: React.ReactNode;
  selectorScope?: 'group' | 'bag';
  hideTabBar?: boolean;
}

const StackBase = ({
  children,
  selectorScope = 'group',
  hideTabBar = false,
}: StackBaseProps) => {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTintColor: colors.text,
        headerTitleStyle: {
          color: colors.text,
        },
        headerLeft: () => (
          <View style={{ paddingLeft: 20 }}>
            <Ionicons
              name='menu-outline'
              size={24}
              color={colors.text}
              onPress={() => navigation.openDrawer?.()}
            />
          </View>
        ),
        headerRight: () => <ContextSelector compact defaultScope={selectorScope} />,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          ...(hideTabBar ? { display: 'none' } : null),
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarShowLabel: false,
        sceneStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      {children}
    </Tabs>
  );
};

export default StackBase;
