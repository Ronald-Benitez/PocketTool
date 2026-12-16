import type { ReminderItem } from '@/src/domain/reminders/types';

import { countReminderSources } from '../RemindersScreen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock('@expo/vector-icons', () => ({
  MaterialIcons: () => null,
}));

jest.mock('@/src/db', () => ({
  useRemindersRepository: () => ({
    fetchPending: () => Promise.resolve([]),
  }),
}));

jest.mock('@/src/lang/LanguageContext', () => ({
  useLanguage: () => ({
    language: 'en',
    t: (key: string) => key,
  }),
}));

jest.mock('@/src/reminders/store', () => ({
  useReminderPlan: () => [],
}));

jest.mock('@/src/ui/theme/ThemeProvider', () => ({
  useTheme: () => ({
    colors: { primary: '#000000', textMuted: '#666666' },
  }),
}));

jest.mock('@/src/ui/feedback/ToastProvider', () => ({
  useToast: () => ({ showToast: jest.fn() }),
}));

jest.mock('../ReminderForm', () => ({
  ReminderForm: () => null,
}));

const reminder = (source: ReminderItem['source']): ReminderItem => ({
  key: `${source}:1`,
  source,
  title: source,
  body: '',
  date: 0,
  url: '/',
  channelId: 'default',
});

describe('countReminderSources', () => {
  it('counts every item once under all and per source', () => {
    const counts = countReminderSources([
      reminder('manual'),
      reminder('manual'),
      reminder('vehicle'),
    ]);

    expect(counts).toMatchObject({
      all: 3,
      manual: 2,
      vehicle: 1,
      fixed: 0,
      financing: 0,
      cardCut: 0,
      cardPayment: 0,
    });
  });

  it('returns zeroes for an empty list', () => {
    expect(countReminderSources([])).toEqual({
      all: 0,
      manual: 0,
      fixed: 0,
      financing: 0,
      cardCut: 0,
      cardPayment: 0,
      vehicle: 0,
    });
  });
});
