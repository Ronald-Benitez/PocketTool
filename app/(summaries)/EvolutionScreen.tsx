import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import RecordsModal, {
  type RecordsModalRef,
} from '@/src/components/records/RecordsModal';
import { BalanceModeToggle } from '@/src/components/summaries/BalanceModeToggle';
import { SummaryModeToggle } from '@/src/components/summaries/SummaryModeToggle';
import { EvolutionCalendar } from '@/src/components/summaries/EvolutionCalendar';
import { EvolutionHeatmapCard } from '@/src/components/summaries/EvolutionHeatmap';
import {
  useGroups,
  usePersonSettlementsRepository,
  useRecords,
} from '@/src/db';
import { mapDatabaseError } from '@/src/db/errors';
import {
  buildEvolutionHeatmap,
  buildGroupEvolution,
  buildGroupEvolutionCharts,
  buildGroupTopCategories,
  type EvolutionHeatmapDimension,
  type EvolutionRecord,
} from '@/src/domain/summaries/groupEvolution';
import { useFeature } from '@/src/features';
import { useBalanceMode } from '@/src/hooks/useBalanceMode';
import { useConfigs } from '@/src/hooks/useConfigs';
import { useSummaryMode } from '@/src/hooks/useSummaryMode';
import type { Group } from '@/src/interfaces/schema';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useDataStore } from '@/src/stores';
import { formatDate } from '@/src/utils/date';
import { Button } from '@/src/ui/actions/Button';
import { ChartCard } from '@/src/ui/charts';
import { EmptyState } from '@/src/ui/feedback/EmptyState';
import { LoadingState } from '@/src/ui/feedback/LoadingState';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { MultiSelectField } from '@/src/ui/forms/MultiSelectField';
import { MoneySourceProvider } from '@/src/ui/money';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Screen } from '@/src/ui/primitives/Screen';
import { Surface } from '@/src/ui/primitives/Surface';

type GroupRange = 3 | 6 | 12;
type ChartMode = 'balance' | 'accumulated';

const EvolutionScreen = () => {
  const { language, t } = useLanguage();
  const { showToast } = useToast();
  const showCharts = useFeature('charts');
  const showSavings = useFeature('savings');
  const { configs } = useConfigs();
  const { Categories, PaymentMethods, PaymentTypes, RecordTypes } = useDataStore();
  const groupsRepository = useGroups();
  const recordsRepository = useRecords();
  const settlementsRepository = usePersonSettlementsRepository();
  const groupsRef = useRef(groupsRepository);
  const recordsRef = useRef(recordsRepository);
  const settlementsRef = useRef(settlementsRepository);
  groupsRef.current = groupsRepository;
  recordsRef.current = recordsRepository;
  settlementsRef.current = settlementsRepository;

  const { mode: balanceMode } = useBalanceMode();
  const { mode: summaryMode } = useSummaryMode();
  const effectiveBalanceMode = showSavings ? balanceMode : 'consumption';

  const [groups, setGroups] = useState<Group[]>([]);
  const [range, setRange] = useState<GroupRange>(6);
  const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>([]);
  const [records, setRecords] = useState<EvolutionRecord[]>([]);
  const [settlements, setSettlements] = useState<
    Awaited<ReturnType<typeof settlementsRepository.fetchForGroups>>
  >([]);
  const [loading, setLoading] = useState(true);
  const [chartMode, setChartMode] = useState<ChartMode>('balance');
  const [heatmapDimension, setHeatmapDimension] =
    useState<EvolutionHeatmapDimension>('type');
  const [calendarMode, setCalendarMode] = useState<'group' | 'month'>('group');
  const recordsModalRef = useRef<RecordsModalRef | null>(null);

  const sortedGroups = useMemo(
    () =>
      [...groups].sort((left, right) => {
        const leftKey =
          left.period_start ?? (left.year ?? 0) * 12 + (left.month ?? 0);
        const rightKey =
          right.period_start ?? (right.year ?? 0) * 12 + (right.month ?? 0);
        return leftKey - rightKey;
      }),
    [groups]
  );

  const loadGroups = useCallback(async () => {
    try {
      const next = await groupsRef.current.fetchGroups();
      setGroups(next);
    } catch (cause) {
      if (__DEV__) console.warn('[summaries] evolution groups failed', cause);
      const mapped = mapDatabaseError(cause, t('toast.error'));
      showToast({
        message: t(`dbErrors.${mapped.code}` as never),
        type: 'error',
      });
    }
  }, [showToast, t]);

  useFocusEffect(
    useCallback(() => {
      if (showCharts) void loadGroups();
    }, [loadGroups, showCharts])
  );

  useEffect(() => {
    if (!sortedGroups.length) return;
    setSelectedGroupIds((current) => {
      const valid = current.filter((id) =>
        sortedGroups.some((group) => group.id === id)
      );
      if (valid.length > 0) return valid;
      return sortedGroups.slice(-range).flatMap((group) =>
        typeof group.id === 'number' ? [group.id] : []
      );
    });
  }, [range, sortedGroups]);

  const allGroupIds = useMemo(
    () =>
      sortedGroups.flatMap((group) =>
        typeof group.id === 'number' ? [group.id] : []
      ),
    [sortedGroups]
  );
  const allGroupKey = allGroupIds.join(',');
  useEffect(() => {
    const groupIds = allGroupKey
      ? allGroupKey.split(',').map((value) => Number(value))
      : [];
    if (!showCharts || groupIds.length === 0) {
      setRecords([]);
      setSettlements([]);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all([
      recordsRef.current.fetchRecordsForGroups(groupIds),
      settlementsRef.current.fetchForGroups(groupIds),
    ])
      .then(([nextRecords, nextSettlements]) => {
        if (!active) return;
        setRecords(nextRecords as EvolutionRecord[]);
        setSettlements(nextSettlements);
      })
      .catch((cause) => {
        if (!active) return;
        if (__DEV__) console.warn('[summaries] evolution records failed', cause);
        const mapped = mapDatabaseError(cause, t('toast.error'));
        showToast({
          message: t(`dbErrors.${mapped.code}` as never),
          type: 'error',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [allGroupKey, showCharts, showToast, t]);

  const selectedGroups = useMemo(
    () =>
      sortedGroups.filter(
        (group) =>
          typeof group.id === 'number' && selectedGroupIds.includes(group.id)
      ),
    [selectedGroupIds, sortedGroups]
  );
  const selectedGroupIdSet = useMemo(
    () =>
      new Set(
        selectedGroups.flatMap((group) =>
          typeof group.id === 'number' ? [group.id] : []
        )
      ),
    [selectedGroups]
  );
  const allowedTypeIds = useMemo(
    () => new Set(configs?.recordTypes ?? []),
    [configs?.recordTypes]
  );

  const points = useMemo(
    () =>
      buildGroupEvolution({
        groups: selectedGroups.flatMap((group) =>
          typeof group.id === 'number'
            ? [
                {
                  id: group.id,
                  name: group.group_name,
                  period_start: group.period_start,
                  period_end: group.period_end,
                  year: group.year,
                  month: group.month,
                },
              ]
            : []
        ),
        records,
        settlements,
        recordTypes: RecordTypes ?? [],
        allowedTypeIds,
        balanceMode: effectiveBalanceMode,
        summaryMode,
      }),
    [
      allowedTypeIds,
      effectiveBalanceMode,
      RecordTypes,
      records,
      selectedGroups,
      settlements,
      summaryMode,
    ]
  );

  const charts = useMemo(
    () =>
      buildGroupEvolutionCharts(points, {
        balance: t('resume.evolution.balanceTitle'),
        income: t('resume.evolution.income'),
        expense: t('resume.evolution.expense'),
        cumulative: t('resume.evolution.net'),
      }),
    [points, t]
  );

  const categoryNames = useMemo(
    () =>
      new Map(
        (Categories ?? []).flatMap((category) =>
          category.id === undefined
            ? []
            : [[category.id, category.category_name] as const]
        )
      ),
    [Categories]
  );

  const topCategories = useMemo(
    () =>
      buildGroupTopCategories({
        records,
        groupIds: selectedGroupIdSet,
        names: categoryNames,
        allowedTypeIds,
        recordTypes: RecordTypes ?? [],
        summaryMode,
        cashMode: effectiveBalanceMode === 'cash',
        othersLabel: t('resume.evolution.others'),
        seriesLabel: t('resume.evolution.expense'),
      }),
    [
      allowedTypeIds,
      categoryNames,
      effectiveBalanceMode,
      records,
      RecordTypes,
      selectedGroupIdSet,
      summaryMode,
      t,
    ]
  );

  const paymentTypeByMethod = useMemo(
    () =>
      new Map(
        (PaymentMethods ?? []).flatMap((method) =>
          method.id === undefined || method.payment_type_id == null
            ? []
            : [[method.id, method.payment_type_id] as const]
        )
      ),
    [PaymentMethods]
  );

  const heatmapNames = useMemo(() => {
    if (heatmapDimension === 'category') return categoryNames;
    if (heatmapDimension === 'paymentType') {
      return new Map(
        (PaymentTypes ?? []).flatMap((type) =>
          type.id === undefined
            ? []
            : [[type.id, type.payment_type_name ?? String(type.id)] as const]
        )
      );
    }
    if (heatmapDimension === 'method') {
      return new Map(
        (PaymentMethods ?? []).flatMap((method) =>
          method.id === undefined
            ? []
            : [[method.id, method.method_name] as const]
        )
      );
    }
    return new Map(
      (RecordTypes ?? []).flatMap((type) =>
        type.id === undefined ? [] : [[type.id, type.type_name] as const]
      )
    );
  }, [PaymentMethods, PaymentTypes, RecordTypes, categoryNames, heatmapDimension]);

  const heatmap = useMemo(
    () =>
      buildEvolutionHeatmap({
        points,
        records,
        dimension: heatmapDimension,
        names: heatmapNames,
        allowedTypeIds,
        recordTypes: RecordTypes ?? [],
        summaryMode,
        cashMode: effectiveBalanceMode === 'cash',
        paymentTypeByMethod,
      }),
    [
      allowedTypeIds,
      effectiveBalanceMode,
      heatmapDimension,
      heatmapNames,
      paymentTypeByMethod,
      points,
      records,
      RecordTypes,
      summaryMode,
    ]
  );

  const applyLast = (count: GroupRange) => {
    setRange(count);
    setSelectedGroupIds(
      sortedGroups
        .slice(-count)
        .flatMap((group) => (typeof group.id === 'number' ? [group.id] : []))
    );
  };

  const isLastRange = (count: GroupRange) => {
    const ids = sortedGroups
      .slice(-count)
      .flatMap((group) => (typeof group.id === 'number' ? [group.id] : []));
    return (
      ids.length === selectedGroupIds.length &&
      ids.every((id, index) => id === selectedGroupIds[index])
    );
  };

  const openDay = useCallback(
    async (dayRecords: EvolutionRecord[]) => {
      if (dayRecords.length === 0) return;
      const ids = new Set(
        dayRecords.flatMap((record) =>
          typeof record.id === 'number' ? [record.id] : []
        )
      );
      try {
        const groupIds = [
          ...new Set(
            dayRecords.flatMap((record) =>
              typeof record.group_id === 'number' ? [record.group_id] : []
            )
          ),
        ];
        const views = (
          await Promise.all(
            groupIds.map((id) => recordsRef.current.fetchRecords(id))
          )
        )
          .flatMap((records) => records ?? [])
          .filter((record) => record && record.id != null && ids.has(record.id));
        if (views.length > 0) recordsModalRef.current?.open(views);
      } catch (cause) {
        if (__DEV__) console.warn('[summaries] day records failed', cause);
      }
    },
    []
  );

  if (!showCharts) return null;

  const hasData = points.some((point) => point.recordCount > 0);
  const empty = (
    <EmptyState
      title={t('resume.evolution.empty')}
      description={t('resume.evolution.emptyBody')}
    />
  );
  const groupOptions = sortedGroups.flatMap((group) => {
    if (typeof group.id !== 'number') return [];
    const date = group.period_start ?? group.period_end;
    return [
      {
        value: group.id,
        label: date
          ? `${group.group_name} · ${formatDate(date, language)}`
          : group.group_name,
      },
    ];
  });

  return (
    <>
      <Screen scroll edges={['left', 'right']}>
        <Stack gap='lg'>
          <Stack gap='sm'>
            <AppText color='muted'>{t('resume.evolution.subtitle')}</AppText>
            <BalanceModeToggle />
            {effectiveBalanceMode === 'consumption' ? (
              <SummaryModeToggle />
            ) : null}
          </Stack>

          <Surface variant='outlined' padding='md'>
            <Stack gap='sm'>
              <AppText variant='subtitle'>{t('resume.evolution.selectGroups')}</AppText>
              <Row gap='xs' wrap>
                {([3, 6, 12] as GroupRange[]).map((count) => (
                  <Button
                    key={count}
                    label={t(
                      count === 3
                        ? 'resume.evolution.last3'
                        : count === 6
                          ? 'resume.evolution.last6'
                          : 'resume.evolution.last12'
                    )}
                    size='sm'
                    variant={isLastRange(count) ? 'primary' : 'outline'}
                    onPress={() => applyLast(count)}
                  />
                ))}
              </Row>
              <MultiSelectField<number>
                label={t('resume.evolution.selectGroups')}
                title={t('resume.evolution.selectGroups')}
                values={selectedGroupIds}
                options={groupOptions}
                onChange={setSelectedGroupIds}
                doneLabel={t('confirm')}
                closeLabel={t('cancel')}
                searchable
              />
              <AppText variant='caption' color='muted'>
                {t('resume.evolution.selectedCount', {
                  count: selectedGroupIds.length,
                })}
              </AppText>
            </Stack>
          </Surface>

          {loading ? (
            <LoadingState />
          ) : !hasData ? (
            empty
          ) : (
            <MoneySourceProvider
              source={{
                kind: 'summary',
                name: t('resume.evolution.title'),
                scope: 'summaryEvolution',
              }}
            >
              <Stack gap='md'>
                <ChartCard
                  chartKey='summaries.cashflow'
                  title={t('resume.evolution.cashflowTitle')}
                  subtitle={t('resume.evolution.cashflowSubtitle')}
                  spec={charts.cashflow}
                  height={230}
                  empty={empty}
                />
                <Stack gap='xs'>
                  <Row gap='xs' wrap>
                    <Button
                      label={t('resume.evolution.balanceTitle')}
                      size='sm'
                      variant={chartMode === 'balance' ? 'primary' : 'outline'}
                      onPress={() => setChartMode('balance')}
                    />
                    <Button
                      label={t('resume.evolution.cumulativeTitle')}
                      size='sm'
                      variant={
                        chartMode === 'accumulated' ? 'primary' : 'outline'
                      }
                      onPress={() => setChartMode('accumulated')}
                    />
                  </Row>
                  <ChartCard
                    chartKey='summaries.balance'
                    title={t(
                      chartMode === 'balance'
                        ? 'resume.evolution.balanceTitle'
                        : 'resume.evolution.cumulativeTitle'
                    )}
                    subtitle={t(
                      chartMode === 'balance'
                        ? 'resume.evolution.balanceSubtitle'
                        : 'resume.evolution.cumulativeSubtitle'
                    )}
                    spec={
                      chartMode === 'balance'
                        ? charts.balance
                        : charts.accumulated
                    }
                    height={230}
                    empty={empty}
                  />
                  {chartMode === 'accumulated' ? (
                    <AppText variant='caption' color='muted'>
                      {t('resume.evolution.note')}
                    </AppText>
                  ) : null}
                </Stack>
                <ChartCard
                  chartKey='summaries.topCategories'
                  title={t('resume.evolution.topTitle')}
                  subtitle={t('resume.evolution.topSubtitle')}
                  spec={topCategories}
                  height={240}
                  empty={empty}
                />
                <EvolutionHeatmapCard
                  heatmap={heatmap}
                  dimension={heatmapDimension}
                  onDimensionChange={setHeatmapDimension}
                  onCellPress={openDay}
                  title={t('resume.evolution.heatmapTitle')}
                  empty={t('resume.evolution.heatmapEmpty')}
                  dimensions={{
                    type: t('resume.evolution.heatmapTypes'),
                    paymentType: t('resume.evolution.heatmapPaymentTypes'),
                    category: t('resume.evolution.heatmapCategories'),
                    method: t('resume.evolution.heatmapMethods'),
                  }}
                  less={t('resume.evolution.heatmapLess')}
                  more={t('resume.evolution.heatmapMore')}
                />
                <EvolutionCalendar
                  points={points}
                  records={records}
                  recordTypes={RecordTypes ?? []}
                  selectedGroupIds={selectedGroupIdSet}
                  mode={calendarMode}
                  onModeChange={setCalendarMode}
                  onDayPress={openDay}
                  title={t('resume.evolution.calendarTitle')}
                  groupModeLabel={t('resume.evolution.calendarGroup')}
                  monthModeLabel={t('resume.evolution.calendarMonth')}
                  empty={t('resume.evolution.calendarEmpty')}
                />
              </Stack>
            </MoneySourceProvider>
          )}

          <AppText variant='caption' color='muted'>
            {t('resume.evolution.note')}
          </AppText>
        </Stack>
      </Screen>
      <RecordsModal ref={recordsModalRef} />
    </>
  );
};

export default EvolutionScreen;
