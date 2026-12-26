import type { TranslationKey } from '@/src/lang/messages';
import type { WhatsNewItemId } from '@/src/lang/messages/whatsNew';

export type ReleaseNoteKind = 'feature' | 'improvement' | 'fix';

export type ReleaseNoteItem = {
  kind: ReleaseNoteKind;
  titleKey: TranslationKey;
  bodyKey: TranslationKey;
};

export type ReleaseNote = {
  version: string;
  /** ISO date (YYYY-MM-DD) used only for display. */
  date: string;
  items: ReleaseNoteItem[];
};

/**
 * First release that includes the release notes screen. When no stored version
 * exists, this release is shown once to users updating from an older build.
 */
export const RELEASE_NOTES_LAUNCH_EXCEPTION_VERSION = '4.0.5';

const whatsNewItem = (
  id: WhatsNewItemId,
  kind: ReleaseNoteKind
): ReleaseNoteItem => ({
  kind,
  titleKey: `whatsNew.items.${id}.title` as TranslationKey,
  bodyKey: `whatsNew.items.${id}.body` as TranslationKey,
});

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: '4.0.5',
    date: '2026-11-17',
    items: [
      whatsNewItem('sharedPurchases', 'feature'),
      whatsNewItem('personStatement', 'feature'),
      whatsNewItem('balanceModes', 'improvement'),
      whatsNewItem('amountSharing', 'feature'),
      whatsNewItem('autoRefresh', 'improvement'),
      whatsNewItem('centeredPickers', 'improvement'),
      whatsNewItem('cardPaymentDate', 'feature'),
      whatsNewItem('fuelSegments', 'improvement'),
      whatsNewItem('whatsNewRelease', 'feature'),
    ],
  },
  {
    version: '4.0.6',
    date: '2026-11-18',
    items: [
      whatsNewItem('closing', 'feature'),
      whatsNewItem('closingPeriod', 'improvement'),
      whatsNewItem('pendingCardDate', 'improvement'),
      whatsNewItem('pendingFixedDates', 'improvement'),
      whatsNewItem('cardSavingRule', 'fix'),
      whatsNewItem('summaryEffects', 'fix'),
      whatsNewItem('stableGroup', 'fix'),
      whatsNewItem('backupSettings', 'improvement'),
    ],
  },
  {
    version: '4.0.7',
    date: '2026-11-19',
    items: [
      whatsNewItem('groupPeriods', 'feature'),
      whatsNewItem('autoGroup', 'feature'),
      whatsNewItem('periodSuggestion', 'improvement'),
      whatsNewItem('nativeCharts', 'feature'),
      whatsNewItem('chartPreferences', 'improvement'),
      whatsNewItem('androidAvailability', 'fix'),
    ],
  },
  {
    version: '4.0.8',
    date: '2026-12-05',
    items: [
      whatsNewItem('experienceLevels', 'feature'),
      whatsNewItem('quickCapture', 'feature'),
      whatsNewItem('homeDashboard', 'feature'),
      whatsNewItem('budgetExpected', 'feature'),
      whatsNewItem('shoppingList', 'feature'),
      whatsNewItem('bags', 'feature'),
      whatsNewItem('dataAi', 'feature'),
      whatsNewItem('backupRestore', 'improvement'),
      whatsNewItem('polish', 'fix'),
    ],
  },
  {
    version: '4.0.9',
    date: '2026-12-06',
    items: [
      whatsNewItem('androidWidgets', 'feature'),
      whatsNewItem('reminders', 'feature'),
      whatsNewItem('updateReliability', 'fix'),
    ],
  },
  {
    version: '4.1.0',
    date: '2026-12-07',
    items: [
      whatsNewItem('fuelComparison', 'feature'),
      whatsNewItem('fuelPrecision', 'improvement'),
      whatsNewItem('savingsPayments', 'feature'),
      whatsNewItem('fuelPartialFills', 'fix'),
    ],
  },
  {
    version: '4.2.0',
    date: '2026-12-09',
    items: [
      whatsNewItem('drawerSections', 'feature'),
      whatsNewItem('navigationHubs', 'improvement'),
      whatsNewItem('groupEvolution', 'feature'),
      whatsNewItem('cardReminders', 'feature'),
      whatsNewItem('financingExtraPayment', 'improvement'),
      whatsNewItem('budgetCreationError', 'fix'),
      whatsNewItem('evolutionWidgets', 'feature'),
    ],
  },
  {
    version: '4.3.0',
    date: '2026-12-15',
    items: [
      whatsNewItem('remindersFilters', 'improvement'),
      whatsNewItem('evolutionTransfers', 'feature'),
      whatsNewItem('evolutionMemory', 'improvement'),
      whatsNewItem('vehicleScenarios', 'feature'),
      whatsNewItem('longSelectors', 'improvement'),
      whatsNewItem('summaryTransfers', 'improvement'),
    ],
  },
  {
    version: '4.4.0',
    date: '2026-12-18',
    items: [
      whatsNewItem('categoryIcons', 'feature'),
      whatsNewItem('recordRow', 'improvement'),
      whatsNewItem('zipBackup', 'improvement'),
      whatsNewItem('swipeFixes', 'fix'),
    ],
  },
  {
    version: '4.5.0',
    date: '2026-12-22',
    items: [
      whatsNewItem('recordImages', 'feature'),
      whatsNewItem('recordImageQuality', 'improvement'),
      whatsNewItem('backupImages', 'improvement'),
      whatsNewItem('maintenanceDetail', 'feature'),
      whatsNewItem('creditsAvailable', 'fix'),
      whatsNewItem('closingConfiguredPeriod', 'fix'),
      whatsNewItem('closingCardGroupTotal', 'improvement'),
      whatsNewItem('budgetCollapsible', 'improvement'),
      whatsNewItem('vehicleLinkedRecordRefresh', 'fix'),
      whatsNewItem('quickRecordCapture', 'feature'),
      whatsNewItem('quickAddChoice', 'feature'),
      whatsNewItem('widgetScaling', 'improvement'),
      whatsNewItem('aiDuplicateWarning', 'improvement'),
    ],
  },
];
