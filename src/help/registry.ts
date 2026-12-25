import type { TranslationKey } from '@/src/lang/messages';
import type {
  HelpCategory,
  HelpTopic,
  HelpTopicId,
} from './types';

type HelpTopicSeed = Omit<
  HelpTopic,
  'titleKey' | 'summaryKey' | 'sections'
>;

const topicKeys = (id: HelpTopicId) => ({
  titleKey: `help.topics.${id}.title` as TranslationKey,
  summaryKey: `help.topics.${id}.summary` as TranslationKey,
  sections: {
    what: {
      titleKey: `help.topics.${id}.what.title` as TranslationKey,
      bodyKey: `help.topics.${id}.what.body` as TranslationKey,
    },
    how: {
      titleKey: `help.topics.${id}.how.title` as TranslationKey,
      bodyKey: `help.topics.${id}.how.body` as TranslationKey,
    },
    steps: {
      titleKey: `help.topics.${id}.steps.title` as TranslationKey,
      stepKeys: [
        `help.topics.${id}.steps.step1`,
        `help.topics.${id}.steps.step2`,
        `help.topics.${id}.steps.step3`,
      ] as TranslationKey[],
    },
    example: {
      titleKey: `help.topics.${id}.example.title` as TranslationKey,
      bodyKey: `help.topics.${id}.example.body` as TranslationKey,
    },
    tips: {
      titleKey: `help.topics.${id}.tips.title` as TranslationKey,
      bodyKey: `help.topics.${id}.tips.body` as TranslationKey,
    },
    warning: {
      titleKey: `help.topics.${id}.warning.title` as TranslationKey,
      bodyKey: `help.topics.${id}.warning.body` as TranslationKey,
    },
  },
});

const seeds: HelpTopicSeed[] = [
  {
    id: 'gettingStarted',
    icon: 'rocket-launch',
    category: 'start',
    related: ['groups', 'records'],
  },
  {
    id: 'dashboard',
    icon: 'dashboard-customize',
    category: 'start',
    related: ['gettingStarted', 'records', 'summaries', 'experience'],
  },
  {
    id: 'whatsNew',
    icon: 'new-releases',
    category: 'start',
    related: ['gettingStarted', 'theme', 'filters'],
  },
  {
    id: 'groups',
    icon: 'folder',
    category: 'start',
    related: ['gettingStarted', 'records', 'closing', 'fixeds'],
  },
  {
    id: 'records',
    icon: 'receipt-long',
    category: 'records',
    related: ['groups', 'fixeds', 'filters'],
  },
  {
    id: 'quickCapture',
    icon: 'keyboard-voice',
    category: 'records',
    related: ['records', 'experience'],
  },
  {
    id: 'fixeds',
    icon: 'event-repeat',
    category: 'records',
    related: ['records', 'summaries', 'people'],
  },
  {
    id: 'summaries',
    icon: 'insights',
    category: 'records',
    related: ['records', 'budgets', 'amountModes'],
  },
  {
    id: 'charts',
    icon: 'bar-chart',
    category: 'records',
    related: ['summaries', 'budgets', 'savings', 'credits', 'vehicle'],
  },
  {
    id: 'budgets',
    icon: 'pie-chart',
    category: 'planning',
    related: ['summaries', 'records', 'budgetTemplates', 'fixeds', 'amountModes'],
  },
  {
    id: 'budgetTemplates',
    icon: 'dashboard-customize',
    category: 'planning',
    related: ['budgets', 'fixeds'],
  },
  {
    id: 'vehicle',
    icon: 'directions-car',
    category: 'tools',
    related: ['vehicleFuel', 'vehicleMaintenance', 'vehicleReminders'],
  },
  {
    id: 'vehicleFuel',
    icon: 'local-gas-station',
    category: 'tools',
    related: ['vehicle', 'vehicleMaintenance'],
  },
  {
    id: 'vehicleMaintenance',
    icon: 'build',
    category: 'tools',
    related: ['vehicle', 'vehicleReminders'],
  },
  {
    id: 'vehicleReminders',
    icon: 'event-repeat',
    category: 'tools',
    related: ['vehicleMaintenance', 'vehicleFuel'],
  },
  {
    id: 'credits',
    icon: 'credit-card',
    category: 'money',
    related: ['financings', 'records', 'summaries', 'amountModes'],
  },
  {
    id: 'financings',
    icon: 'account-balance',
    category: 'money',
    related: ['credits', 'records', 'fixeds', 'people'],
  },
  {
    id: 'people',
    icon: 'people',
    category: 'records',
    related: ['fixeds', 'financings', 'summaries', 'sharedPurchases'],
  },
  {
    id: 'sharedPurchases',
    icon: 'receipt-long',
    category: 'records',
    related: ['records', 'people', 'fixeds', 'amountModes'],
  },
  {
    id: 'settlements',
    icon: 'payments',
    category: 'records',
    related: ['people', 'sharedPurchases', 'groups', 'summaries'],
  },
  {
    id: 'amountModes',
    icon: 'tune',
    category: 'records',
    related: ['summaries', 'budgets', 'credits'],
  },
  {
    id: 'savings',
    icon: 'savings',
    category: 'money',
    related: ['summaries', 'closing'],
  },
  {
    id: 'bags',
    icon: 'inventory-2',
    category: 'tools',
    related: ['savings', 'shopping', 'summaries', 'records'],
  },
  {
    id: 'shopping',
    icon: 'shopping-cart',
    category: 'planning',
    related: ['records', 'groups', 'summaries', 'budgets'],
  },
  {
    id: 'closing',
    icon: 'calculate',
    category: 'planning',
    related: ['groups', 'summaries', 'credits', 'savings', 'records'],
  },
  {
    id: 'filters',
    icon: 'filter-alt',
    category: 'tools',
    related: ['records', 'summaries'],
  },
  {
    id: 'theme',
    icon: 'palette',
    category: 'tools',
    related: ['gettingStarted'],
  },
  {
    id: 'experience',
    icon: 'tune',
    category: 'tools',
    related: ['gettingStarted', 'records', 'theme'],
  },
  {
    id: 'backup',
    icon: 'backup',
    category: 'tools',
    related: ['experience', 'theme', 'gettingStarted'],
  },
  {
    id: 'widgets',
    icon: 'widgets',
    category: 'start',
    related: ['dashboard', 'records', 'shopping', 'vehicleFuel', 'experience'],
  },
  {
    id: 'reminders',
    icon: 'notifications',
    category: 'tools',
    related: ['fixeds', 'vehicleReminders', 'widgets', 'experience'],
  },
  {
    id: 'aiData',
    icon: 'auto-awesome',
    category: 'tools',
    related: [
      'gettingStarted',
      'experience',
      'budgets',
      'shopping',
      'backup',
      'fixeds',
      'vehicle',
    ],
  },
];

export const HELP_TOPICS: HelpTopic[] = seeds.map((seed) => ({
  ...seed,
  ...topicKeys(seed.id),
}));

export const HELP_CATEGORIES: HelpCategory[] = [
  'start',
  'records',
  'planning',
  'money',
  'tools',
];

export const getHelpTopic = (id: string | undefined): HelpTopic | undefined =>
  HELP_TOPICS.find((topic) => topic.id === id);

export const getTopicsByCategory = (category: HelpCategory): HelpTopic[] =>
  HELP_TOPICS.filter((topic) => topic.category === category);
