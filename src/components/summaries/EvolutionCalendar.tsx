import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  signedExpenseCents,
  type EvolutionRecord,
  type EvolutionRecordType,
  type GroupEvolutionPoint,
} from '@/src/domain/summaries/groupEvolution';
import { useLanguage } from '@/src/lang/LanguageContext';
import { formatDate } from '@/src/utils/date';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

export type EvolutionCalendarMode = 'group' | 'month';

type EvolutionCalendarProps = {
  points: readonly GroupEvolutionPoint[];
  records: readonly EvolutionRecord[];
  recordTypes: readonly EvolutionRecordType[];
  selectedGroupIds: ReadonlySet<number>;
  mode: EvolutionCalendarMode;
  onModeChange: (mode: EvolutionCalendarMode) => void;
  onDayPress: (records: EvolutionRecord[]) => void;
  title: string;
  groupModeLabel: string;
  monthModeLabel: string;
  empty: string;
};

type DayData = {
  records: EvolutionRecord[];
  incomeCents: number;
  expenseCents: number;
  totalCents: number;
  dominantTypeId: number | null;
};

type MonthSection = {
  monthStart: number;
  start: number;
  end: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

const startOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1).getTime();

const endOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999).getTime();

const monthStartAt = (value: number) => startOfMonth(new Date(value));

const formatMonth = (value: number, months: string[]) => {
  const date = new Date(value);
  return `${months[date.getMonth()] ?? ''} ${date.getFullYear()}`;
};

const buildMonthSections = (
  start: number,
  end: number
): MonthSection[] => {
  const sections: MonthSection[] = [];
  let cursor = monthStartAt(start);
  const last = monthStartAt(end);
  let guard = 0;
  while (cursor <= last && guard < 36) {
    const date = new Date(cursor);
    const monthEnd = endOfMonth(date);
    sections.push({
      monthStart: cursor,
      start: Math.max(cursor, start),
      end: Math.min(monthEnd, end),
    });
    cursor = startOfMonth(new Date(date.getFullYear(), date.getMonth() + 1, 1));
    guard += 1;
  }
  return sections;
};

export const EvolutionCalendar = ({
  points,
  records,
  recordTypes,
  selectedGroupIds,
  mode,
  onModeChange,
  onDayPress,
  title,
  groupModeLabel,
  monthModeLabel,
  empty,
}: EvolutionCalendarProps) => {
  const { getMonths, language, t } = useLanguage();
  const { colors } = useTheme();
  const months = getMonths();
  const effectMap = useMemo(
    () =>
      new Map(
        recordTypes.flatMap((type) =>
          type.id === undefined ? [] : [[type.id, type.effect ?? ''] as const]
        )
      ),
    [recordTypes]
  );
  const typesById = useMemo(
    () =>
      new Map(
        recordTypes.flatMap((type) =>
          type.id === undefined ? [] : [[type.id, type] as const]
        )
      ),
    [recordTypes]
  );
  const selectedKey = Array.from(selectedGroupIds)
    .sort((left, right) => left - right)
    .join(',');
  const [activeGroupIndex, setActiveGroupIndex] = useState(0);
  const safeGroupIndex = Math.min(
    Math.max(0, activeGroupIndex),
    Math.max(0, points.length - 1)
  );
  const activePoint = points[safeGroupIndex] ?? null;
  const activeGroupId = activePoint?.group.id ?? null;

  useEffect(() => {
    setActiveGroupIndex(0);
  }, [selectedKey]);

  const activeRecords = useMemo(
    () =>
      activeGroupId == null
        ? []
        : records.filter((record) => record.group_id === activeGroupId),
    [activeGroupId, records]
  );

  const recordDates = activeRecords
    .map((record) => record.date)
    .filter((value) => value > 0);
  const groupStart = recordDates.length ? Math.min(...recordDates) : null;
  const groupEnd = recordDates.length ? Math.max(...recordDates) : null;

  const latestAnchor = points.length
    ? Math.max(...points.map((point) => point.end).filter((value) => value > 0))
    : 0;
  const [monthAnchor, setMonthAnchor] = useState(() =>
    monthStartAt(latestAnchor)
  );

  useEffect(() => {
    if (mode === 'month') {
      setMonthAnchor(monthStartAt(latestAnchor || Date.now()));
    }
  }, [latestAnchor, mode]);

  const sections = useMemo(() => {
    if (mode === 'month') {
      const start = monthStartAt(monthAnchor);
      return [
        {
          monthStart: start,
          start,
          end: endOfMonth(new Date(start)),
        },
      ];
    }
    if (groupStart == null || groupEnd == null) return [];
    return buildMonthSections(groupStart, groupEnd);
  }, [groupEnd, groupStart, mode, monthAnchor]);

  const dayData = useMemo(() => {
    const map = new Map<number, DayData>();
    const relevant = mode === 'group' ? activeRecords : records;
    const firstSection = sections[0];
    const lastSection = sections[sections.length - 1];
    const visibleStart = firstSection?.start ?? 0;
    const visibleEnd = lastSection?.end ?? 0;
    for (const record of relevant) {
      if (record.date < visibleStart || record.date > visibleEnd) continue;
      if (mode === 'month') {
        const date = new Date(record.date);
        const anchorDate = new Date(monthAnchor);
        if (
          date.getFullYear() !== anchorDate.getFullYear() ||
          date.getMonth() !== anchorDate.getMonth()
        ) {
          continue;
        }
      }
      const key = startOfDay(new Date(record.date));
      const current = map.get(key) ?? {
        records: [],
        incomeCents: 0,
        expenseCents: 0,
        totalCents: 0,
        dominantTypeId: null,
      };
      current.records.push(record);
      const effect =
        record.record_type_id != null
          ? effectMap.get(record.record_type_id)
          : null;
      const amount = Math.abs(record.amount ?? 0);
      if (effect === '+') current.incomeCents += amount;
      // Expense aggregates net returns: `-` adds and `+` subtracts.
      current.expenseCents += signedExpenseCents(effect, amount);
      current.totalCents = Math.max(0, current.expenseCents);
      if (record.record_type_id != null) {
        const previousType = current.dominantTypeId;
        if (previousType == null) {
          current.dominantTypeId = record.record_type_id;
        } else {
          const previousAmount = current.records
            .filter((entry) => entry.record_type_id === previousType)
            .reduce((total, entry) => total + Math.abs(entry.amount ?? 0), 0);
          const currentAmount = current.records
            .filter((entry) => entry.record_type_id === record.record_type_id)
            .reduce((total, entry) => total + Math.abs(entry.amount ?? 0), 0);
          if (currentAmount > previousAmount) {
            current.dominantTypeId = record.record_type_id;
          }
        }
      }
      map.set(key, current);
    }
    return map;
  }, [
    activeRecords,
    effectMap,
    mode,
    monthAnchor,
    records,
    sections,
  ]);

  const maxDayTotal = Math.max(
    1,
    ...[...dayData.values()].map((value) => value.totalCents)
  );

  const legend = useMemo(() => {
    const seen = new Map<number, EvolutionRecordType>();
    for (const value of dayData.values()) {
      for (const record of value.records) {
        if (record.record_type_id == null) continue;
        const type = typesById.get(record.record_type_id);
        if (type) seen.set(record.record_type_id, type);
      }
    }
    return [...seen.values()];
  }, [dayData, typesById]);

  const weekdays =
    language === 'es'
      ? ['L', 'M', 'M', 'J', 'V', 'S', 'D']
      : ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  const shiftMonth = (delta: number) => {
    const date = new Date(monthAnchor);
    setMonthAnchor(
      new Date(date.getFullYear(), date.getMonth() + delta, 1).getTime()
    );
  };

  const renderDay = (timestamp: number, dayNumber: number) => {
    const data = dayData.get(timestamp);
    const hasRecords = Boolean(data && data.records.length > 0);
    const type =
      data?.dominantTypeId != null
        ? typesById.get(data.dominantTypeId)
        : null;
    const color = type?.record_color || colors.primary;
    const ratio = data ? data.totalCents / maxDayTotal : 0;
    return (
      <Pressable
        key={timestamp}
        onPress={() => {
          if (hasRecords && data) onDayPress(data.records);
        }}
        disabled={!hasRecords}
        accessibilityRole='button'
        accessibilityLabel={`${formatDate(timestamp, language)}: ${
          data?.totalCents ?? 0
        }`}
        style={{ width: '14.2857%', height: 48, padding: 2 }}
      >
        <View
          style={{
            flex: 1,
            borderRadius: 8,
            backgroundColor: hasRecords ? color : colors.surfaceMuted,
            opacity: hasRecords ? 0.16 + ratio * 0.7 : 0.45,
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppText variant='caption' color={hasRecords ? 'default' : 'muted'}>
            {dayNumber}
          </AppText>
          {data && (data.incomeCents > 0 || data.expenseCents > 0) ? (
            <View
              style={{
                position: 'absolute',
                left: 8,
                right: 8,
                bottom: 5,
                flexDirection: 'row',
                gap: 2,
              }}
            >
              {data.incomeCents > 0 ? (
                <View
                  style={{
                    height: 2,
                    backgroundColor: colors.success,
                    width: `${Math.min(
                      100,
                      Math.max(4, (data.incomeCents / maxDayTotal) * 100)
                    )}%`,
                  }}
                />
              ) : null}
              {data.expenseCents > 0 ? (
                <View
                  style={{
                    height: 2,
                    backgroundColor: colors.danger,
                    width: `${Math.min(
                      100,
                      Math.max(4, (data.expenseCents / maxDayTotal) * 100)
                    )}%`,
                  }}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      </Pressable>
    );
  };

  const renderSection = (section: MonthSection) => {
    const startDate = new Date(section.start);
    const endDate = new Date(section.end);
    const firstWeekday = (startDate.getDay() + 6) % 7;
    const dayCount =
      Math.floor((startOfDay(endDate) - startOfDay(startDate)) / DAY_MS) + 1;
    const cells: (number | null)[] = [
      ...Array.from({ length: firstWeekday }, () => null),
      ...Array.from({ length: dayCount }, (_, index) => index + 1),
    ];
    while (cells.length % 7 !== 0) cells.push(null);
    return (
      <Stack key={section.monthStart} gap='xs'>
        {mode === 'group' ? (
          <AppText weight='600'>{formatMonth(section.monthStart, months)}</AppText>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cells.map((day, index) => {
            if (day == null) {
              return (
                <View
                  key={`empty-${section.monthStart}-${index}`}
                  style={{ width: '14.2857%', height: 48 }}
                />
              );
            }
            const timestamp =
              startOfDay(startDate) + (day - 1) * DAY_MS;
            return renderDay(timestamp, startDate.getDate() + day - 1);
          })}
        </View>
      </Stack>
    );
  };

  return (
    <Surface variant='outlined' padding='md'>
      <Stack gap='sm'>
        <AppText variant='subtitle'>{title}</AppText>
        <Row gap='xs' wrap>
          <Pressable
            onPress={() => onModeChange('group')}
            accessibilityRole='button'
            accessibilityState={{ selected: mode === 'group' }}
            style={{
              minHeight: 40,
              paddingHorizontal: 12,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: mode === 'group' ? colors.primary : colors.border,
              backgroundColor: mode === 'group' ? colors.primary : colors.surface,
              justifyContent: 'center',
            }}
          >
            <AppText
              variant='caption'
              color={mode === 'group' ? 'inverse' : 'default'}
            >
              {groupModeLabel}
            </AppText>
          </Pressable>
          <Pressable
            onPress={() => onModeChange('month')}
            accessibilityRole='button'
            accessibilityState={{ selected: mode === 'month' }}
            style={{
              minHeight: 40,
              paddingHorizontal: 12,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: mode === 'month' ? colors.primary : colors.border,
              backgroundColor: mode === 'month' ? colors.primary : colors.surface,
              justifyContent: 'center',
            }}
          >
            <AppText
              variant='caption'
              color={mode === 'month' ? 'inverse' : 'default'}
            >
              {monthModeLabel}
            </AppText>
          </Pressable>
        </Row>

        {mode === 'group' ? (
          <Row justify='space-between' align='center'>
            <Pressable
              onPress={() =>
                setActiveGroupIndex((value) => Math.max(0, value - 1))
              }
              disabled={safeGroupIndex <= 0}
              accessibilityRole='button'
              accessibilityLabel={t('resume.evolution.previousGroup')}
              style={{ minHeight: 40, minWidth: 40, justifyContent: 'center' }}
            >
              <AppText
                variant='subtitle'
                color={safeGroupIndex > 0 ? 'primary' : 'disabled'}
              >
                ‹
              </AppText>
            </Pressable>
            <Stack gap='xxs' align='center'>
              <AppText weight='600' numberOfLines={1}>
                {activePoint?.label ?? ''}
              </AppText>
              {groupStart != null && groupEnd != null ? (
                <AppText variant='caption' color='muted'>
                  {formatDate(groupStart, language)} –{' '}
                  {formatDate(groupEnd, language)}
                </AppText>
              ) : null}
              <AppText variant='caption' color='muted'>
                {t('resume.evolution.groupCounter', {
                  current: safeGroupIndex + 1,
                  total: points.length,
                })}
              </AppText>
            </Stack>
            <Pressable
              onPress={() =>
                setActiveGroupIndex((value) =>
                  Math.min(points.length - 1, value + 1)
                )
              }
              disabled={safeGroupIndex >= points.length - 1}
              accessibilityRole='button'
              accessibilityLabel={t('resume.evolution.nextGroup')}
              style={{ minHeight: 40, minWidth: 40, justifyContent: 'center' }}
            >
              <AppText
                variant='subtitle'
                color={safeGroupIndex < points.length - 1 ? 'primary' : 'disabled'}
              >
                ›
              </AppText>
            </Pressable>
          </Row>
        ) : (
          <Row justify='space-between' align='center'>
            <Pressable
              onPress={() => shiftMonth(-1)}
              accessibilityRole='button'
              accessibilityLabel={t('resume.evolution.previousMonth')}
              style={{ minHeight: 40, minWidth: 40, justifyContent: 'center' }}
            >
              <AppText variant='subtitle' color='primary'>
                ‹
              </AppText>
            </Pressable>
            <AppText weight='600'>
              {formatMonth(monthAnchor, months)}
            </AppText>
            <Pressable
              onPress={() => shiftMonth(1)}
              accessibilityRole='button'
              accessibilityLabel={t('resume.evolution.nextMonth')}
              style={{ minHeight: 40, minWidth: 40, justifyContent: 'center' }}
            >
              <AppText variant='subtitle' color='primary'>
                ›
              </AppText>
            </Pressable>
          </Row>
        )}

        <Row justify='space-between' align='center'>
          <AppText variant='caption' color='muted'>
            {t('resume.evolution.heatmapLess')}
          </AppText>
          <Row gap='xs' align='center'>
            {[0.15, 0.35, 0.55, 0.75, 0.95].map((ratio) => (
              <View
                key={ratio}
                style={{
                  width: 18,
                  height: 10,
                  borderRadius: 3,
                  backgroundColor: colors.primary,
                  opacity: ratio,
                }}
              />
            ))}
          </Row>
          <AppText variant='caption' color='muted'>
            {t('resume.evolution.heatmapMore')}
          </AppText>
        </Row>

        <View style={{ flexDirection: 'row' }}>
          {weekdays.map((day, index) => (
            <View key={`${day}-${index}`} style={{ width: '14.2857%' }}>
              <AppText variant='caption' color='muted' align='center'>
                {day}
              </AppText>
            </View>
          ))}
        </View>

        {sections.length === 0 ? (
          <AppText variant='caption' color='muted'>
            {empty}
          </AppText>
        ) : (
          sections.map((section) => renderSection(section))
        )}

        {legend.length > 0 ? (
          <Row gap='sm' wrap>
            {legend.map((type) => (
              <Row key={type.id} gap='xxs' align='center'>
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: type.record_color || colors.primary,
                  }}
                />
                <AppText variant='caption' color='muted'>
                  {type.type_name}
                </AppText>
              </Row>
            ))}
          </Row>
        ) : null}
        <AppText variant='caption' color='muted'>
          {t('resume.evolution.calendarHint')}
        </AppText>
      </Stack>
    </Surface>
  );
};
