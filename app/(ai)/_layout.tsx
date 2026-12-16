import { Tabs } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';

import StackBase from '@/src/components/navigation/stack-base';
import { useLanguage } from '@/src/lang/LanguageContext';

export default function Layout() {
  const { t } = useLanguage();

  return (
    <StackBase>
      <Tabs.Screen
        name='index'
        options={{
          title: t('ai.tabs.export'),
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons
              name='file-upload'
              size={size}
              color={color as string | undefined}
            />
          ),
        }}
      />
      <Tabs.Screen
        name='import'
        options={{
          title: t('ai.tabs.import'),
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons
              name='file-download'
              size={size}
              color={color as string | undefined}
            />
          ),
        }}
      />
      <Tabs.Screen
        name='agent'
        options={{
          title: t('ai.tabs.agent'),
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons
              name='smart-toy'
              size={size}
              color={color as string | undefined}
            />
          ),
        }}
      />
    </StackBase>
  );
}
