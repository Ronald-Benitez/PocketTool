import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import RecordsModal, {
  type RecordsModalRef,
} from '@/src/components/records/RecordsModal';
import { CategoryIcon } from '@/src/components/catalogs/categories/CategoryIcon';
import { BalanceModeToggle } from '@/src/components/summaries/BalanceModeToggle';
import { SummaryModeToggle } from '@/src/components/summaries/SummaryModeToggle';
import { CategoryXAxisLabel } from '@/src/components/summaries/CategoryXAxisLabel';
import { EvolutionCalendar } from '@/src/components/summaries/EvolutionCalendar';
import {
  EvolutionHeatmapCard,
  type EvolutionHeatmapRow,
} from '@/src/components/summaries/EvolutionHeatmap';
import {
  useGroups,
  usePersonSettlementsRepository,
  useRecords,
} from '@/src/db';
import { mapDatabaseError } from '@/src/db/errors';
import {
  buildCategoryExpenseChart,
  buildCategoryExpenseRows,
  buildEvolutionHeatmap,
  buildGroupEvolution,
  buildGroupEvolutionCharts,
  buildTransferCategories,
  buildTransferCategoriesChart,
  limitCategoryExpenseRows,
  type EvolutionRecord,
} from '@/src/domain/summaries/groupEvolution';
import { useFeature } from '@/src/features';
import { useBalanceMode } from '@/src/hooks/useBalanceMode';
import { useConfigs } from '@/src/hooks/useConfigs';
import {
  EVOLUTION_TOP_LIMITS,
  useEvolutionSelectors,
  type EvolutionRange,
} from '@/src/hooks/useEvolutionSelectors';
import { useSummaryMode } from '@/src/hooks/useSummaryMode';
import type { Group } from '@/src/interfaces/schema';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useDataStore } from '@/src/stores';
import { formatDate } from '@/src/utils/date';
import { Button } from '@/src/ui/actions/Button';
import {
  ChartCard,
  useChartPreferences,
  type ChartXLabelRenderArgs,
} from '@/src/ui/charts';
import { FinanceValue } from '@/src/ui/data-display/FinanceValue';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { SectionCard } from '@/src/ui/data-display/SectionCard';
import { EmptyState } from '@/src/ui/feedback/EmptyState';
import { LoadingState } from '@/src/ui/feedback/LoadingState';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { MultiSelectField } from '@/src/ui/forms/MultiSelectField';
import { MoneySourceProvider } from '@/src/ui/money';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Screen } from '@/src/ui/primitives/Screen';
import { Surface } from '@/src/ui/primitives/Surface';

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
  const [records, setRecords] = useState<EvolutionRecord[]>([]);
  const [settlements, setSettlements] = useState<
    Awaited<ReturnType<typeof settlementsRepository.fetchForGroups>>
  >([]);
  const [loading, setLoading] = useState(true);
  const recordsModalRef = useRef<RecordsModalRef | null>(null);
  const chartPreferences = useChartPreferences();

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
  const sortedGroupIds = useMemo(
    () =>
      sortedGroups.flatMap((group) =>
        typeof group.id === 'number' ? [group.id] : []
      ),
    [sortedGroups]
  );
  const {
    selectedGroupIds,
    chartMode,
    heatmapDimension,
    calendarMode,
    topLimit,
    topLabelMode,
    setSelectedGroupIds,
    setChartMode,
    setHeatmapDimension,
    setCalendarMode,
    setTopLimit,
    setTopLabelMode,
    applyLastRange,
  } = useEvolutionSelectors(sortedGroupIds);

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

  const allGroupKey = sortedGroupIds.join(',');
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

  const recordEffectById = useMemo(
    () =>
      new Map(
        (RecordTypes ?? []).flatMap((type) =>
          type.id === undefined ? [] : [[type.id, type.effect ?? ''] as const]
        )
      ),
    [RecordTypes]
  );
  const recordsByGroupId = useMemo(() => {
    const byGroup = new Map<number, EvolutionRecord[]>();
    for (const record of records) {
      if (record.group_id == null) continue;
      const list = byGroup.get(record.group_id) ?? [];
      list.push(record);
      byGroup.set(record.group_id, list);
    }
    return byGroup;
  }, [records]);
  const groupForLabel = useCallback(
    (label: string) => points.find((point) => point.label === label)?.group,
    [points]
  );

  const charts = useMemo(
    () =>
      buildGroupEvolutionCharts(points, {
        balance: t('resume.evolution.balanceTitle'),
        income: t('resume.evolution.income'),
        expense: t('resume.evolution.expense'),
        net: t('resume.evolution.netSeries'),
        transfers: t('resume.evolution.transfersTitle'),
        cumulative: t('resume.evolution.net'),
      }),
    [points, t]
  );

  const cashflowSeries = useMemo(
    () => [
      { key: 'income', label: t('resume.evolution.income') },
      { key: 'expense', label: t('resume.evolution.expense') },
      { key: 'transfers', label: t('resume.evolution.transfersTitle') },
      { key: 'net', label: t('resume.evolution.netSeries') },
    ],
    [t]
  );
  const hiddenCashflowSeries =
    chartPreferences.get('summaries.cashflow', {}).hiddenSeries ?? [];
  const toggleCashflowSeries = (key: string) => {
    const hidden = new Set(hiddenCashflowSeries);
    if (hidden.has(key)) hidden.delete(key);
    else hidden.add(key);
    chartPreferences.setHiddenSeries('summaries.cashflow', [...hidden]);
  };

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

  const categoryById = useMemo(
    () =>
      new Map(
        (Categories ?? []).flatMap((category) =>
          category.id === undefined
            ? []
            : [[category.id, category] as const]
        )
      ),
    [Categories]
  );

  const transferCategories = useMemo(
    () =>
      buildTransferCategories({
        records,
        groupIds: selectedGroupIdSet,
        names: categoryNames,
        allowedTypeIds,
        recordTypes: RecordTypes ?? [],
        uncategorizedLabel: t('resume.evolution.uncategorized'),
      }),
    [
      allowedTypeIds,
      categoryNames,
      RecordTypes,
      records,
      selectedGroupIdSet,
      t,
    ]
  );

  const transferChart = useMemo(
    () =>
      buildTransferCategoriesChart(
        transferCategories,
        t('resume.evolution.transfersTitle')
      ),
    [transferCategories, t]
  );

  const topCategoryRows = useMemo(
    () =>
      buildCategoryExpenseRows({
        records,
        groupIds: selectedGroupIdSet,
        names: categoryNames,
        allowedTypeIds,
        recordTypes: RecordTypes ?? [],
        summaryMode,
        cashMode: effectiveBalanceMode === 'cash',
      }),
    [
      allowedTypeIds,
      categoryNames,
      effectiveBalanceMode,
      records,
      RecordTypes,
      selectedGroupIdSet,
      summaryMode,
    ]
  );
  const displayedTopCategoryRows = useMemo(
    () =>
      limitCategoryExpenseRows(
        topCategoryRows,
        topLimit,
        t('resume.evolution.others')
      ),
    [topCategoryRows, topLimit, t]
  );
  const topCategories = useMemo(
    () =>
      buildCategoryExpenseChart(
        displayedTopCategoryRows,
        t('resume.evolution.expense')
      ),
    [displayedTopCategoryRows, t]
  );
  const topRowByLabel = useMemo(
    () => new Map(displayedTopCategoryRows.map((row) => [row.label, row])),
    [displayedTopCategoryRows]
  );
  const renderTopXLabel = useCallback(
    ({ label, text, x, y, index, rotation }: ChartXLabelRenderArgs) => {
      const row = topRowByLabel.get(String(label));
      const category =
        row?.categoryId != null ? categoryById.get(row.categoryId) : undefined;
      return (
        <CategoryXAxisLabel
          key={`top-x-${index}`}
          category={category}
          text={text}
          x={x}
          y={y}
          rotation={rotation}
        />
      );
    },
    [categoryById, topRowByLabel]
  );

  const renderHeatmapRowLabel = useCallback(
    (row: EvolutionHeatmapRow) => {
      const category = categoryById.get(Number(row.key));
      if (!category) {
        return (
          <AppText variant='caption' numberOfLines={1}>
            {row.label}
          </AppText>
        );
      }
      return (
        <Row gap='xxs' align='center'>
          <CategoryIcon category={category} size='sm' />
          <AppText
            variant='caption'
            numberOfLines={1}
            style={{ flexShrink: 1 }}
          >
            {row.label}
          </AppText>
        </Row>
      );
    },
    [categoryById]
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

  const applyLast = (count: EvolutionRange) => {
    applyLastRange(count);
  };

  const isLastRange = (count: EvolutionRange) => {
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

  const hasData = points.some(
    (point) => point.recordCount > 0 || point.transferCount > 0
  );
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
                {([3, 6, 12] as EvolutionRange[]).map((count) => (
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
                  onPointPress={(point, entry) => {
                    const group = groupForLabel(point.label);
                    if (!group || typeof group.id !== 'number') return;
                    const groupRecords = recordsByGroupId.get(group.id) ?? [];
                    if (!entry) {
                      void openDay(groupRecords);
                      return;
                    }
                    const effect =
                      entry.seriesKey === 'income'
                        ? '+'
                        : entry.seriesKey === 'expense'
                          ? '-'
                          : entry.seriesKey === 'transfers'
                            ? '='
                            : null;
                    const filtered =
                      effect == null
                        ? groupRecords
                        : groupRecords.filter(
                            (record) =>
                              record.record_type_id != null &&
                              recordEffectById.get(record.record_type_id) ===
                                effect
                          );
                    void openDay(filtered);
                  }}
                  actions={
                    <Row gap='xs' wrap>
                      {cashflowSeries.map((item) => {
                        const active =
                          !hiddenCashflowSeries.includes(item.key);
                        return (
                          <Button
                            key={item.key}
                            label={item.label}
                            size='sm'
                            variant={active ? 'primary' : 'outline'}
                            onPress={() => toggleCashflowSeries(item.key)}
                          />
                        );
                      })}
                    </Row>
                  }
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
                    onPointPress={(point) => {
                      const group = groupForLabel(point.label);
                      if (!group || typeof group.id !== 'number') return;
                      void openDay(recordsByGroupId.get(group.id) ?? []);
                    }}
                  />
                  {chartMode === 'accumulated' ? (
                    <AppText variant='caption' color='muted'>
                      {t('resume.evolution.note')}
                    </AppText>
                  ) : null}
                </Stack>
                {transferChart ? (
                  <ChartCard
                    chartKey='summaries.transfers'
                    title={t('resume.evolution.transfersTitle')}
                    subtitle={t('resume.evolution.transfersHint')}
                    spec={transferChart}
                    height={220}
                    empty={empty}
                  />
                ) : null}
                {transferCategories.length > 0 ? (
                  <SectionCard
                    title={t('resume.evolution.transfersByCategory')}
                    variant='muted'
                    padded={false}
                    collapsible
                  >
                    {transferCategories.map((row, index) => (
                      <ListItem
                        key={row.categoryId ?? 'none'}
                        title={row.label}
                        leading={
                          <CategoryIcon
                            category={
                              categoryById.get(row.categoryId ?? -1) ?? {
                                category_name: row.label,
                              }
                            }
                            size='sm'
                          />
                        }
                        subtitle={t('resume.evolution.transferCount', {
                          count: row.count,
                        })}
                        trailing={
                          <FinanceValue
                            cents={row.cents}
                            tone='transfer'
                            size='sm'
                          />
                        }
                        showDivider={index < transferCategories.length - 1}
                        onPress={() => {
                          void openDay(row.records);
                        }}
                      />
                    ))}
                  </SectionCard>
                ) : null}
                <Stack gap='xs'>
                  <Row gap='xs' wrap>
                    <AppText variant='caption' color='muted'>
                      {t('resume.evolution.topLimit')}
                    </AppText>
                    {EVOLUTION_TOP_LIMITS.map((count) => (
                      <Button
                        key={count}
                        label={String(count)}
                        size='sm'
                        variant={topLimit === count ? 'primary' : 'outline'}
                        onPress={() => setTopLimit(count)}
                      />
                    ))}
                  </Row>
                  <Row gap='xs' wrap>
                    <AppText variant='caption' color='muted'>
                      {t('resume.evolution.topLabel')}
                    </AppText>
                    <Button
                      label={t('resume.evolution.topLabelName')}
                      accessibilityLabel={`${t('resume.evolution.topLabel')}: ${t('resume.evolution.topLabelName')}`}
                      size='sm'
                      variant={topLabelMode === 'name' ? 'primary' : 'outline'}
                      onPress={() => setTopLabelMode('name')}
                    />
                    <Button
                      label={t('resume.evolution.topLabelIcon')}
                      accessibilityLabel={`${t('resume.evolution.topLabel')}: ${t('resume.evolution.topLabelIcon')}`}
                      size='sm'
                      variant={topLabelMode === 'icon' ? 'primary' : 'outline'}
                      onPress={() => setTopLabelMode('icon')}
                    />
                  </Row>
                  <ChartCard
                    chartKey='summaries.topCategories'
                    title={t('resume.evolution.topTitle')}
                    subtitle={t('resume.evolution.topSubtitle', {
                      count: topLimit,
                    })}
                    spec={topCategories}
                    height={topLimit <= 5 ? 240 : 240 + (topLimit - 5) * 14}
                    empty={empty}
                    renderXLabel={
                      topLabelMode === 'icon' ? renderTopXLabel : undefined
                    }
                    onPointPress={(point) => {
                      const row = displayedTopCategoryRows.find(
                        (entry) => entry.label === point.label
                      );
                      if (row) void openDay(row.records);
                    }}
                  />
                  <AppText variant='caption' color='muted'>
                    {t('resume.evolution.topDrillHint')}
                  </AppText>
                </Stack>
                <EvolutionHeatmapCard
                  heatmap={heatmap}
                  dimension={heatmapDimension}
                  onDimensionChange={setHeatmapDimension}
                  onCellPress={openDay}
                  renderRowLabel={
                    heatmapDimension === 'category'
                      ? renderHeatmapRowLabel
                      : undefined
                  }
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
