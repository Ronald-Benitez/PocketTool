import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  DrawerContentScrollView,
  DrawerItem,
  useDrawerStatus,
  type DrawerContentComponentProps,
} from 'expo-router/drawer';
import { Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';

import { useFeatures } from '@/src/features';
import { useLanguage } from '@/src/lang/LanguageContext';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

import { useDrawerPreferences } from './drawer-preferences';
import {
  DRAWER_HOME_ITEM,
  DRAWER_SYSTEM_ITEMS,
  getDrawerSectionForRoute,
  getVisibleDrawerSections,
  isDrawerItemEnabled,
  type DrawerIconName,
  type DrawerItem as DrawerItemDescriptor,
  type DrawerSection,
  type DrawerSectionId,
} from './drawer-sections';

const DrawerGlyph = ({
  icon,
  size,
  color,
}: {
  icon: DrawerIconName;
  size: number;
  color: string;
}) => {
  if (icon.family === 'material') {
    return <MaterialIcons name={icon.name} size={size} color={color} />;
  }
  if (icon.family === 'materialCommunity') {
    return <MaterialCommunityIcons name={icon.name} size={size} color={color} />;
  }
  return <Ionicons name={icon.name} size={size} color={color} />;
};

const CustomDrawer = (props: DrawerContentComponentProps) => {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const enabled = useFeatures((state) => state.enabled);
  const defaultSection = useDrawerPreferences((state) => state.defaultSection);
  const hiddenSections = useDrawerPreferences((state) => state.hiddenSections);
  const loadPreferences = useDrawerPreferences((state) => state.load);

  const [expanded, setExpanded] = useState<DrawerSectionId | null>(null);
  const drawerStatus = useDrawerStatus();

  const activeRoute = props.state.routes[props.state.index]?.name;
  const activeSection = getDrawerSectionForRoute(activeRoute);
  const sections = useMemo(
    () => getVisibleDrawerSections(enabled, hiddenSections),
    [enabled, hiddenSections]
  );

  useEffect(() => {
    void loadPreferences();
  }, [loadPreferences]);

  useEffect(() => {
    if (drawerStatus !== 'open') return;
    const fallback =
      defaultSection && sections.some((section) => section.id === defaultSection)
        ? defaultSection
        : null;
    setExpanded(activeSection ?? fallback);
  }, [activeSection, defaultSection, drawerStatus, sections]);

  const navigate = (route: string) => {
    props.navigation.navigate(route as never);
  };

  const renderItem = (item: DrawerItemDescriptor, indent = false) => (
    <DrawerItem
      key={item.route}
      label={t(item.titleKey)}
      focused={activeRoute === item.route}
      icon={({ size, color }) => (
        <DrawerGlyph icon={item.icon} size={size} color={color as string} />
      )}
      activeTintColor={colors.primary}
      inactiveTintColor={colors.textMuted}
      activeBackgroundColor={colors.surfaceMuted}
      onPress={() => navigate(item.route)}
      style={indent ? { marginLeft: 12 } : undefined}
    />
  );

  const renderSection = (section: DrawerSection) => {
    const isOpen = expanded === section.id;
    return (
      <View key={section.id}>
        <ListItem
          title={t(section.titleKey)}
          leading={
            <DrawerGlyph
              icon={section.icon}
              size={20}
              color={isOpen ? colors.primary : colors.textMuted}
            />
          }
          trailing={
            <MaterialIcons
              name={isOpen ? 'expand-less' : 'expand-more'}
              size={20}
              color={colors.textMuted}
            />
          }
          onPress={() => setExpanded(isOpen ? null : section.id)}
          accessibilityState={{ expanded: isOpen }}
        />
        {isOpen ? section.items.map((item) => renderItem(item, true)) : null}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <DrawerContentScrollView
        {...props}
        contentContainerStyle={{ backgroundColor: colors.surface }}
      >
        {renderItem(DRAWER_HOME_ITEM)}
        {sections.map(renderSection)}
      </DrawerContentScrollView>

      <SafeAreaView
        edges={['bottom']}
        style={{
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.surface,
          paddingVertical: 8,
        }}
      >
        {DRAWER_SYSTEM_ITEMS.filter((item) =>
          isDrawerItemEnabled(item, enabled)
        ).map((item) => renderItem(item))}
      </SafeAreaView>
    </View>
  );
};

export default CustomDrawer;
