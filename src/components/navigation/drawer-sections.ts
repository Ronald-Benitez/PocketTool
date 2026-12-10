import type { ComponentProps } from 'react';
import { Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';

import type { FeatureId } from '@/src/features';
import type { TranslationKey } from '@/src/lang/messages';

type IoniconsName = ComponentProps<typeof Ionicons>['name'];
type MaterialIconsName = ComponentProps<typeof MaterialIcons>['name'];
type MaterialCommunityName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type DrawerIconName =
  | { family: 'ionicons'; name: IoniconsName }
  | { family: 'material'; name: MaterialIconsName }
  | { family: 'materialCommunity'; name: MaterialCommunityName };

export const DRAWER_SECTION_IDS = ['daily', 'planning', 'modules'] as const;

export type DrawerSectionId = (typeof DRAWER_SECTION_IDS)[number];

export type DrawerItem = {
  /** Route name exactly as declared in `Drawer.Screen`. */
  route: string;
  titleKey: TranslationKey;
  icon: DrawerIconName;
  feature?: FeatureId;
};

export type DrawerSection = {
  id: DrawerSectionId;
  titleKey: TranslationKey;
  icon: DrawerIconName;
  items: DrawerItem[];
};

export const DEFAULT_OPEN_SECTION_ID: DrawerSectionId = 'daily';

export const DRAWER_HOME_ITEM: DrawerItem = {
  route: 'index',
  titleKey: 'headers.home',
  icon: { family: 'ionicons', name: 'home-outline' },
};

export const DRAWER_SECTIONS: DrawerSection[] = [
  {
    id: 'daily',
    titleKey: 'headers.drawerSections.daily',
    icon: { family: 'ionicons', name: 'today-outline' },
    items: [
      {
        route: '(financials)',
        titleKey: 'headers.financials',
        icon: { family: 'ionicons', name: 'wallet-outline' },
      },
      {
        route: '(fixeds)',
        titleKey: 'headers.commitments',
        icon: { family: 'ionicons', name: 'repeat' },
        feature: 'fixeds',
      },
      {
        route: '(reminders)',
        titleKey: 'headers.reminders',
        icon: { family: 'material', name: 'notifications-none' },
        feature: 'reminders',
      },
      {
        route: '(bags)',
        titleKey: 'headers.bags',
        icon: { family: 'material', name: 'receipt-long' },
      },
      {
        route: '(shopping)/index',
        titleKey: 'headers.shopping',
        icon: { family: 'materialCommunity', name: 'cart-outline' },
        feature: 'shopping',
      },
    ],
  },
  {
    id: 'planning',
    titleKey: 'headers.drawerSections.planning',
    icon: { family: 'ionicons', name: 'compass-outline' },
    items: [
      {
        route: '(budget)',
        titleKey: 'headers.budget',
        icon: { family: 'ionicons', name: 'pie-chart-outline' },
        feature: 'budget',
      },
      {
        route: '(summaries)',
        titleKey: 'headers.financialsIndex',
        icon: { family: 'ionicons', name: 'stats-chart-outline' },
        feature: 'summaries',
      },
      {
        route: '(credits)/index',
        titleKey: 'headers.credits',
        icon: { family: 'materialCommunity', name: 'bank-off-outline' },
        feature: 'credits',
      },
      {
        route: '(savings)/index',
        titleKey: 'headers.savings',
        icon: { family: 'materialCommunity', name: 'piggy-bank-outline' },
        feature: 'savings',
      },
      {
        route: '(closing)',
        titleKey: 'headers.closing',
        icon: { family: 'material', name: 'calculate' },
        feature: 'closing',
      },
    ],
  },
  {
    id: 'modules',
    titleKey: 'headers.drawerSections.modules',
    icon: { family: 'ionicons', name: 'grid-outline' },
    items: [
      {
        route: '(people)',
        titleKey: 'headers.people',
        icon: { family: 'materialCommunity', name: 'account-group-outline' },
        feature: 'people',
      },
      {
        route: '(vehicle)',
        titleKey: 'headers.vehicle',
        icon: { family: 'ionicons', name: 'car-outline' },
        feature: 'vehicle',
      },
    ],
  },
];

export const DRAWER_SYSTEM_ITEMS: DrawerItem[] = [
  {
    route: '(help)/index',
    titleKey: 'headers.help',
    icon: { family: 'materialCommunity', name: 'help-circle-outline' },
  },
  {
    route: '(ai)',
    titleKey: 'headers.ai',
    icon: { family: 'material', name: 'auto-awesome' },
    feature: 'ai',
  },
  {
    route: '(settings)/index',
    titleKey: 'headers.settings',
    icon: { family: 'ionicons', name: 'settings-outline' },
  },
];

export const isDrawerSectionId = (value: unknown): value is DrawerSectionId =>
  typeof value === 'string' &&
  (DRAWER_SECTION_IDS as readonly string[]).includes(value);

export const isDrawerItemEnabled = (
  item: DrawerItem,
  enabled: Partial<Record<FeatureId, boolean>>
) => !item.feature || Boolean(enabled[item.feature]);

/**
 * Returns the sections that still have at least one enabled item and were not
 * hidden from Settings. Empty sections disappear before their header is drawn.
 */
export const getVisibleDrawerSections = (
  enabled: Partial<Record<FeatureId, boolean>>,
  hiddenSections: readonly DrawerSectionId[]
): DrawerSection[] =>
  DRAWER_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => isDrawerItemEnabled(item, enabled)),
  })).filter(
    (section) =>
      section.items.length > 0 && !hiddenSections.includes(section.id)
  );

export const getDrawerSectionForRoute = (
  route: string | undefined
): DrawerSectionId | null => {
  if (!route) return null;
  const match = DRAWER_SECTIONS.find((section) =>
    section.items.some((item) => item.route === route)
  );
  return match?.id ?? null;
};
