import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';

import { useRemindersRepository } from '@/src/db';
import { mapDatabaseError } from '@/src/db/errors';
import type { ReminderItem, ReminderSourceId } from '@/src/domain/reminders/types';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useReminderPlan } from '@/src/reminders/store';
import { formatDateTime } from '@/src/utils/date';
import { Badge, type BadgeTone } from '@/src/ui/data-display/Badge';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { SectionCard } from '@/src/ui/data-display/SectionCard';
import { Button } from '@/src/ui/actions/Button';
import { LinkButton } from '@/src/ui/actions/LinkButton';
import { EmptyState } from '@/src/ui/feedback/EmptyState';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { ReminderForm } from './ReminderForm';

type FilterId = 'all' | ReminderSourceId;

export const countReminderSources = (
  items: readonly ReminderItem[]
): Record<FilterId, number> => {
  const counts: Record<FilterId, number> = {
    all: items.length,
    manual: 0,
    fixed: 0,
    financing: 0,
    cardCut: 0,
    cardPayment: 0,
    vehicle: 0,
  };
  for (const item of items) counts[item.source] += 1;
  return counts;
};

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (value: number) => {
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
};

const sourceIcon: Record<
  ReminderSourceId,
  React.ComponentProps<typeof MaterialIcons>['name']
> = {
  fixed: 'repeat',
  financing: 'account-balance',
  cardCut: 'credit-card',
  cardPayment: 'credit-card',
  vehicle: 'directions-car',
  manual: 'notifications',
};

const sourceLabelKey: Record<ReminderSourceId, string> = {
  fixed: 'reminders.sourceFixed',
  financing: 'reminders.sourceFinancing',
  cardCut: 'reminders.sourceCardCut',
  cardPayment: 'reminders.sourceCardPayment',
  vehicle: 'reminders.sourceVehicle',
  manual: 'reminders.sourceManual',
};

const toneForReminder = (item: ReminderItem, now: number): BadgeTone => {
  if (item.date < now) return 'danger';
  if (startOfDay(item.date) === startOfDay(now)) return 'info';
  return 'neutral';
};

export const RemindersScreen = () => {
  const { t, language } = useLanguage();
  const { showToast } = useToast();
  const { colors } = useTheme();
  const router = useRouter();
  const items = useReminderPlan((state) => state.items);
  const repository = useRemindersRepository();
  const repositoryRef = useRef(repository);
  repositoryRef.current = repository;
  const [filter, setFilter] = useState<FilterId>('all');
  const [formVisible, setFormVisible] = useState(false);
  const [now, setNow] = useState(0);
  const [editing, setEditing] = useState<ReminderItem | null>(null);

  const reportError = useCallback(
    (cause: unknown, label: string) => {
      if (__DEV__) console.warn(label, cause);
      const mapped = mapDatabaseError(cause, t('toast.error'));
      showToast({
        message: t(`dbErrors.${mapped.code}` as never),
        type: 'error',
      });
    },
    [showToast, t]
  );

  useEffect(() => {
    setNow(Date.now());
    // Ensure the section has data even before the first sync tick.
    repositoryRef.current.fetchPending().catch((cause) =>
      reportError(cause, '[reminders] load failed')
    );
  }, [reportError]);


  const filtered = useMemo(
    () => (filter === 'all' ? items : items.filter((item) => item.source === filter)),
    [filter, items]
  );

  const counts = useMemo(() => countReminderSources(items), [items]);

  const groups = useMemo(() => {
    const today = startOfDay(now);
    const buckets: Record<string, ReminderItem[]> = {
      overdue: [],
      today: [],
      tomorrow: [],
      week: [],
      later: [],
    };
    for (const item of filtered) {
      const day = startOfDay(item.date);
      if (item.date < now && day !== today) buckets.overdue.push(item);
      else if (day === today) buckets.today.push(item);
      else if (day === today + DAY_MS) buckets.tomorrow.push(item);
      else if (day <= today + 7 * DAY_MS) buckets.week.push(item);
      else buckets.later.push(item);
    }
    return buckets;
  }, [filtered, now]);

  const openEdit = (item: ReminderItem) => {
    setEditing(item);
    setFormVisible(true);
  };

  const openNew = () => {
    setEditing(null);
    setFormVisible(true);
  };

  const trailingFor = (item: ReminderItem, current: number) => {
    const isOverdue = item.date < current;
    const sameDay = startOfDay(item.date) === startOfDay(current);
    const label = isOverdue
      ? t('reminders.badgeOverdue')
      : sameDay
        ? t('reminders.badgeToday')
        : item.source === 'manual'
          ? t('reminders.badgeManual')
          : null;
    if (!label) return null;
    return <Badge label={label} tone={toneForReminder(item, current)} />;
  };

  const renderItem = (item: ReminderItem) => {
    const manualId =
      item.source === 'manual'
        ? Number(item.key.split(':')[1])
        : null;
    const canEdit = manualId != null && Number.isFinite(manualId);

    return (
      <ListItem
        key={item.key}
        title={item.title}
        subtitle={`${t(sourceLabelKey[item.source] as never)} · ${formatDateTime(
          item.date,
          language,
          { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }
        )}`}
        leading={
          <MaterialIcons
            name={sourceIcon[item.source]}
            size={22}
            color={colors.primary}
          />
        }
        trailing={trailingFor(item, now)}
        onPress={
          canEdit
            ? () => openEdit(item)
            : () => router.push(item.url as never)
        }
        showDivider
      />
    );
  };

  const sections: { key: string; title: string; items: ReminderItem[] }[] = [
    { key: 'overdue', title: t('reminders.sectionOverdue'), items: groups.overdue },
    { key: 'today', title: t('reminders.sectionToday'), items: groups.today },
    { key: 'tomorrow', title: t('reminders.sectionTomorrow'), items: groups.tomorrow },
    { key: 'week', title: t('reminders.sectionWeek'), items: groups.week },
    { key: 'later', title: t('reminders.sectionLater'), items: groups.later },
  ].filter((section) => section.items.length > 0);

  const filters: { id: FilterId; label: string }[] = [
    { id: 'all', label: t('reminders.filterAll') },
    { id: 'manual', label: t('reminders.filterManual') },
    { id: 'fixed', label: t('reminders.filterFixed') },
    { id: 'financing', label: t('reminders.filterFinancing') },
    { id: 'cardCut', label: t('reminders.filterCardCut') },
    { id: 'cardPayment', label: t('reminders.filterCardPayment') },
    { id: 'vehicle', label: t('reminders.filterVehicle') },
  ];

  const openSettings = () => router.push('/(settings)/reminders' as never);

  return (
    <Stack gap='md' style={{ padding: 16 }}>
      <AppText color='muted'>{t('reminders.subtitle')}</AppText>

      <LinkButton
        label={t('reminders.settingsLink')}
        rightIcon={<AppText color='muted'>›</AppText>}
        onPress={openSettings}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Row gap='sm'>
          {filters.map((entry) => (
            <Button
              key={entry.id}
              label={t('reminders.filterCount', {
                label: entry.label,
                count: counts[entry.id],
              })}
              size='sm'
              variant={filter === entry.id ? 'primary' : 'outline'}
              onPress={() => setFilter(entry.id)}
            />
          ))}
        </Row>
      </ScrollView>

      {sections.length === 0 ? (
        <EmptyState
          title={t('reminders.emptyTitle')}
          description={t('reminders.emptyBody')}
        />
      ) : (
        sections.map((section) => (
          <SectionCard
            key={section.key}
            title={section.title}
            padded={false}
            style={{ marginHorizontal: 0 }}
          >
            {section.items.map(renderItem)}
          </SectionCard>
        ))
      )}

      {groups.overdue.length > 0 ? (
        <AppText color='muted'>
          {t('reminders.overdueTitle', { count: groups.overdue.length })}
        </AppText>
      ) : null}

      <Button label={t('reminders.add')} onPress={openNew} />

      <ReminderForm
        visible={formVisible}
        item={editing}
        onClose={() => setFormVisible(false)}
      />
    </Stack>
  );
};

export default RemindersScreen;
