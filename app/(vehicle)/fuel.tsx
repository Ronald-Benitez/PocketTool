import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGroups, useVehicleFuelRepository } from '@/src/db';
import { FuelEntryForm } from '@/src/components/vehicle/FuelEntryForm';
import { FuelSegmentComparison } from '@/src/components/vehicle/FuelSegmentComparison';
import {
  buildFuelStats,
  filterFuelSegments,
  fuelOdometerPoints,
  groupFuelSegments,
  segmentCostCents,
  segmentDistanceKm,
} from '@/src/domain/vehicle/fuel';
import { buildSegmentComparison } from '@/src/domain/vehicle/comparison';
import { groupPeriodFromRow } from '@/src/domain/groups/period';
import { isCalendarMonthPeriod } from '@/src/domain/periods/period';
import {
  buildConsumptionChart,
  buildMobilityComparisonChart,
  buildPriceChart,
  buildTotalSpendChart,
  buildVolumeChart,
  type MobilityChartMode,
} from '@/src/domain/vehicle/charts';
import {
  buildFuelMetrics,
  consumptionDistanceUnit,
  consumptionUnits,
  convertVolume,
  fromKm,
  selectConsumption,
  volumeUnitOf,
} from '@/src/domain/vehicle/units';
import { ChartCard, ChartSection, useChartPreferences } from '@/src/ui/charts';
import type { VehicleFuelEntryView } from '@/src/db/repositories/vehicle';
import type { Group } from '@/src/interfaces/schema';
import { useVehicle } from '@/src/hooks/useVehicle';
import { useGroupRefresh } from '@/src/hooks/useGroupRefresh';
import { FeatureGate } from '@/src/features';
import { useLanguage } from '@/src/lang/LanguageContext';
import { monthKey } from '@/src/lang/keys';
import { useFormatDate } from '@/src/hooks/useFormatDate';
import useRecordsStore from '@/src/stores/RecordsStore';
import {
  formatDecimal,
  formatMoneyWithSymbolPrecision,
  formatPeriodRange,
} from '@/src/utils';
import { MoneySourceProvider } from '@/src/ui/money';
import { Button } from '@/src/ui/actions/Button';
import { Badge } from '@/src/ui/data-display/Badge';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { SectionCard } from '@/src/ui/data-display/SectionCard';
import { InfoHint } from '@/src/ui/overlays/InfoHint';
import { EmptyState } from '@/src/ui/feedback/EmptyState';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { LoadingState } from '@/src/ui/feedback/LoadingState';
import { MultiSelectField } from '@/src/ui/forms/MultiSelectField';
import { SelectField } from '@/src/ui/forms/SelectField';
import { SwitchField } from '@/src/ui/forms/SwitchField';
import { TextField } from '@/src/ui/forms/TextField';
import { AppText } from '@/src/ui/primitives/AppText';
import { Screen } from '@/src/ui/primitives/Screen';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { spacing } from '@/src/ui/theme/tokens';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { refreshWidgets } from '@/src/widgets/sync';

const formats = [
  'mi_gal',
  'km_gal',
  'mi_l',
  'km_l',
  'l_100km',
  'gal_100km',
  'l_60mi',
  'gal_60mi',
] as const;

const FuelScreen = () => {
  const { t, language } = useLanguage();
  const { formatDate } = useFormatDate();
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ new?: string }>();
  const { vehicle, loading } = useVehicle();
  const insets = useSafeAreaInsets();
  const { group } = useRecordsStore();
  const { refreshGroupData } = useGroupRefresh();
  const repository = useVehicleFuelRepository();
  const groupsRepository = useGroups();
  const chartPreferences = useChartPreferences();
  const [entries, setEntries] = useState<VehicleFuelEntryView[]>([]);
  const [formVisible, setFormVisible] = useState(false);
  const [selected, setSelected] = useState<VehicleFuelEntryView | null>(null);
  const [groupFilterMode, setGroupFilterMode] = useState<
    'all' | 'active' | 'groups'
  >('all');
  const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>([]);
  const [filterYear, setFilterYear] = useState(
    String(group?.year ?? new Date().getFullYear())
  );
  const [availableGroups, setAvailableGroups] = useState<Group[]>([]);
  const [compareMode, setCompareMode] = useState(false);
  const [selectedSegmentIds, setSelectedSegmentIds] = useState<number[]>([]);
  const [comparisonVisible, setComparisonVisible] = useState(false);
  const [displayDecimals, setDisplayDecimals] = useState(2);
  const [trimZeros, setTrimZeros] = useState(true);
  const groupYearRef = useRef(group?.year ?? new Date().getFullYear());

  useEffect(() => {
    groupYearRef.current = group?.year ?? new Date().getFullYear();
  }, [group?.year]);

  useEffect(() => {
    if (filterYear.length !== 4) return;
    let active = true;
    groupsRepository
      .fetchGroupsByYear(filterYear)
      .then((rows) => {
        if (active) setAvailableGroups(rows);
      })
      .catch(() => {
        if (active) setAvailableGroups([]);
      });
    return () => {
      active = false;
    };
  }, [filterYear]);

  useEffect(() => {
    if (groupFilterMode !== 'groups' || availableGroups.length === 0) return;
    const valid = new Set(
      availableGroups.flatMap((item) => (item.id == null ? [] : [item.id]))
    );
    setSelectedGroupIds((current) => {
      const next = current.filter((id) => valid.has(id));
      return next.length === current.length ? current : next;
    });
  }, [availableGroups, groupFilterMode]);

  useEffect(() => {
    if (params.new !== '1' || !vehicle) return;
    setSelected(null);
    setFormVisible(true);
    router.setParams({ new: undefined });
  }, [params.new, router, vehicle]);
  const [format, setFormat] = useState<(typeof formats)[number]>('mi_gal');
  const [displayVolumeUnit, setDisplayVolumeUnit] = useState<'L' | 'gal'>('L');
  useEffect(() => {
    if (vehicle?.consumption_format) {
      setFormat(vehicle.consumption_format as (typeof formats)[number]);
    }
  }, [vehicle?.consumption_format]);
  useEffect(() => {
    setDisplayVolumeUnit(vehicle?.volume_unit === 'gal' ? 'gal' : 'L');
  }, [vehicle?.volume_unit]);
  const selectorsKey = (id: number) => `vehicle_fuel_selectors_${id}`;
  const restoredRef = useRef(false);
  useEffect(() => {
    if (!vehicle?.id) {
      restoredRef.current = false;
      return;
    }
    restoredRef.current = false;
    setGroupFilterMode('all');
    setSelectedGroupIds([]);
    setFilterYear(String(groupYearRef.current));
    setDisplayDecimals(2);
    setTrimZeros(true);
    let active = true;
    AsyncStorage.getItem(selectorsKey(vehicle.id))
      .then((raw) => {
        if (!active) return;
        restoredRef.current = true;
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw) as {
            format?: string;
            volumeUnit?: string;
            filterMode?: string;
            filterYear?: string;
            filterGroupIds?: number[];
            displayDecimals?: number;
            comparisonDecimals?: number;
            trimZeros?: boolean;
          };
          if (formats.includes(parsed.format as (typeof formats)[number])) {
            setFormat(parsed.format as (typeof formats)[number]);
          }
          if (parsed.volumeUnit === 'L' || parsed.volumeUnit === 'gal') {
            setDisplayVolumeUnit(parsed.volumeUnit);
          }
          if (
            parsed.filterMode === 'all' ||
            parsed.filterMode === 'active' ||
            parsed.filterMode === 'groups'
          ) {
            setGroupFilterMode(parsed.filterMode);
          }
          if (
            typeof parsed.filterYear === 'string' &&
            /^\d{4}$/.test(parsed.filterYear)
          ) {
            setFilterYear(parsed.filterYear);
          }
          if (Array.isArray(parsed.filterGroupIds)) {
            setSelectedGroupIds(
              parsed.filterGroupIds.filter(
                (id): id is number => typeof id === 'number'
              )
            );
          }
          const storedDecimals =
            typeof parsed.displayDecimals === 'number'
              ? parsed.displayDecimals
              : typeof parsed.comparisonDecimals === 'number'
                ? parsed.comparisonDecimals
                : null;
          if (
            storedDecimals != null &&
            storedDecimals >= 1 &&
            storedDecimals <= 6
          ) {
            setDisplayDecimals(storedDecimals);
          }
          if (typeof parsed.trimZeros === 'boolean') {
            setTrimZeros(parsed.trimZeros);
          }
        } catch {
          // Ignore corrupted preferences and keep the vehicle defaults.
        }
      })
      .catch(() => {
        if (active) restoredRef.current = true;
      });
    return () => {
      active = false;
    };
  }, [vehicle?.id]);
  useEffect(() => {
    if (!vehicle?.id || !restoredRef.current) return;
    AsyncStorage.setItem(
      selectorsKey(vehicle.id),
      JSON.stringify({
        format,
        volumeUnit: displayVolumeUnit,
        filterMode: groupFilterMode,
        filterYear,
        filterGroupIds: selectedGroupIds,
        displayDecimals,
        trimZeros,
      })
    ).catch(() => {
      // Preferences are optional.
    });
  }, [
    vehicle?.id,
    format,
    displayVolumeUnit,
    groupFilterMode,
    filterYear,
    selectedGroupIds,
    displayDecimals,
    trimZeros,
  ]);
  const [refreshKey, setRefreshKey] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setRefreshKey((value) => value + 1);
    }, [])
  );

  useEffect(() => {
    if (!vehicle?.id) {
      setEntries([]);
      return;
    }
    let active = true;
    repository.fetchFuelEntries(vehicle.id).then((rows) => {
      if (!active) return;
      setEntries(rows);
      setSelected((current) =>
        current?.id != null
          ? rows.find((row) => row.id === current.id) ?? current
          : current
      );
    });
    return () => {
      active = false;
    };
    // The repository object is recreated every render; vehicle and refresh are the inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicle?.id, refreshKey]);

  const stats = useMemo(
    () => buildFuelStats(entries, format),
    [entries, format]
  );
  const segments = useMemo(() => groupFuelSegments(entries), [entries]);
  const visibleSegments = useMemo(
    () =>
      filterFuelSegments(
        segments,
        groupFilterMode === 'all'
          ? { mode: 'all' }
          : groupFilterMode === 'active'
            ? { mode: 'active', activeGroupId: group?.id ?? null }
            : { mode: 'groups', groupIds: selectedGroupIds }
      ),
    [segments, groupFilterMode, group?.id, selectedGroupIds]
  );
  const visibleEntryIds = useMemo(
    () =>
      new Set(
        visibleSegments.flatMap((segment) =>
          segment.entries.flatMap((item) =>
            item.entry.id == null ? [] : [item.entry.id]
          )
        )
      ),
    [visibleSegments]
  );
  const visibleAnalyses = useMemo(
    () =>
      stats.entries.filter(
        (item) => item.entry.id != null && visibleEntryIds.has(item.entry.id)
      ),
    [stats.entries, visibleEntryIds]
  );
  const visibleSummary = useMemo(() => {
    const totalSpentCents = visibleAnalyses.reduce(
      (total, item) => total + (item.entry.total_cost ?? 0),
      0
    );
    const completed = visibleSegments.filter((segment) => segment.metrics);
    const distanceKm = completed.reduce(
      (total, segment) => total + (segment.metrics?.distanceKm ?? 0),
      0
    );
    const volumeL = completed.reduce(
      (total, segment) => total + (segment.metrics?.volumeL ?? 0),
      0
    );
    const costCents = completed.reduce(
      (total, segment) => total + segmentCostCents(segment),
      0
    );
    return {
      totalSpentCents,
      distanceKm,
      totalCostCents: costCents,
      averageMetrics:
        distanceKm > 0 && volumeL > 0
          ? buildFuelMetrics({ distanceKm, volumeL, totalCost: costCents })
          : null,
    };
  }, [visibleAnalyses, visibleSegments]);

  useEffect(() => {
    const ids = new Set(visibleSegments.map((segment) => segment.id));
    setSelectedSegmentIds((current) => {
      const next = current.filter((id) => ids.has(id));
      return next.length === current.length ? current : next;
    });
  }, [visibleSegments]);

  const periodLabel = (item: Group) => {
    const period = groupPeriodFromRow(item);
    return isCalendarMonthPeriod(period)
      ? `${t(monthKey(Number(item.month)))} ${item.year}`
      : formatPeriodRange(period, language);
  };
  const toggleSegment = (id: number) => {
    setSelectedSegmentIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id]
    );
  };
  const cancelSelection = () => {
    setSelectedSegmentIds([]);
    setCompareMode(false);
    setComparisonVisible(false);
  };
  const comparisonRows = useMemo(
    () =>
      buildSegmentComparison(
        visibleSegments.filter((segment) =>
          selectedSegmentIds.includes(segment.id)
        ),
        format
      ),
    [visibleSegments, selectedSegmentIds, format]
  );
  const inferredOdometers = useMemo(
    () =>
      new Map(
        fuelOdometerPoints(entries).flatMap((point) =>
          point.id == null ? [] : [[point.id, point.odometer] as const]
        )
      ),
    [entries]
  );
  const consumptionChart = useMemo(
    () =>
      buildConsumptionChart(
        visibleAnalyses,
        format,
        t('vehicle.chart.consumption')
      ),
    [visibleAnalyses, format, t]
  );
  const volumeChart = useMemo(
    () => buildVolumeChart(visibleAnalyses, displayVolumeUnit, t('vehicle.chart.volume')),
    [visibleAnalyses, displayVolumeUnit, t]
  );
  const priceChart = useMemo(
    () => buildPriceChart(visibleAnalyses, displayVolumeUnit, t('vehicle.chart.price')),
    [visibleAnalyses, displayVolumeUnit, t]
  );
  const totalSpendChart = useMemo(
    () =>
      buildTotalSpendChart(
        visibleAnalyses,
        displayVolumeUnit,
        t('vehicle.chart.totalSpent')
      ),
    [visibleAnalyses, displayVolumeUnit, t]
  );
  const displayDistanceUnit = vehicle?.distance_unit === 'km' ? 'km' : 'mi';
  const mobilityMode: MobilityChartMode =
    chartPreferences.get('vehicle.fuel.comparison').mode === 'real'
      ? 'real'
      : 'index';
  const setMobilityMode = (mode: MobilityChartMode) =>
    chartPreferences.setMode('vehicle.fuel.comparison', mode);
  const comparisonChart = useMemo(
    () =>
      buildMobilityComparisonChart(
        visibleAnalyses,
        displayVolumeUnit,
        displayDistanceUnit,
        t('vehicle.chart.comparison'),
        {
          volume: t('vehicle.chart.volume'),
          distance: t('vehicle.chart.distance'),
          total: t('vehicle.chart.totalSpent'),
        },
        mobilityMode
      ),
    [
      visibleAnalyses,
      displayVolumeUnit,
      displayDistanceUnit,
      mobilityMode,
      t,
    ]
  );
  const displayVolumeLabel =
    displayVolumeUnit === 'L'
      ? t('vehicle.vehicle.liters')
      : t('vehicle.vehicle.gallons');
  const summaryDistanceUnit = consumptionDistanceUnit(format);
  const summaryDistanceLabel =
    summaryDistanceUnit === 'km'
      ? t('vehicle.vehicle.kilometers')
      : t('vehicle.vehicle.miles');
  const summaryConsumption = selectConsumption(
    visibleSummary.averageMetrics,
    format
  );
  const summaryCostPerDistance =
    visibleSummary.averageMetrics != null
      ? summaryDistanceUnit === 'km'
        ? visibleSummary.averageMetrics.costPerKm
        : visibleSummary.averageMetrics.costPerMi
      : null;
  const summaryAveragePrice =
    visibleSummary.averageMetrics != null
      ? displayVolumeUnit === 'L'
        ? visibleSummary.averageMetrics.pricePerL
        : visibleSummary.averageMetrics.pricePerGal
      : null;
  const settingsFilterLabel =
    groupFilterMode === 'all'
      ? t('vehicle.fuel.filter.all')
      : groupFilterMode === 'active'
        ? t('vehicle.fuel.filter.active')
        : t('vehicle.fuel.filter.groups');
  const settingsSummary = `${t(`vehicle.formats.${format}`)} · ${displayVolumeLabel} · ${displayDecimals} ${t('vehicle.fuel.decimals')} · ${settingsFilterLabel}`;

  if (!vehicle) {
    return (
      <Screen scroll>
        <EmptyState
          title={t('vehicle.empty.noVehiclesTitle')}
          description={t('vehicle.empty.noVehiclesBody')}
          icon={<MaterialIcons name='directions-car' size={28} color={colors.textMuted} />}
        />
      </Screen>
    );
  }

  return (
    <View style={styles.screen}>
    <Screen
      scroll
      edges={['left', 'right']}
      contentContainerStyle={{ paddingBottom: compareMode ? 160 : 0 }}
    >
      <MoneySourceProvider
        source={{
          kind: 'vehicle',
          id: vehicle?.id ?? null,
          name: vehicle?.name ?? t('vehicle.fuel.title'),
          scope: 'vehicleFuel',
        }}
      >
      <Stack gap='xl'>
        <Row justify='space-between' align='flex-start' gap='md'>
          <Stack gap='xxs' style={{ flex: 1 }}>
            <Row gap='xs' align='center'>
              <AppText variant='title'>{t('vehicle.fuel.title')}</AppText>
              <InfoHint
                title={t('vehicle.fuel.title')}
                body={t('vehicle.fuel.subtitle')}
              />
            </Row>
          </Stack>
          <Button
            label={t('vehicle.actions.addFuel')}
            size='sm'
            onPress={() => {
              setSelected(null);
              setFormVisible(true);
            }}
          />
        </Row>

        <SectionCard
          title={t('vehicle.fuel.settings')}
          subtitle={settingsSummary}
          collapsible
          defaultCollapsed
        >
          <Stack gap='sm'>
            <SelectField
              label={t('vehicle.fuel.consumption')}
              value={format}
              options={formats.map((item) => ({
                label: t(`vehicle.formats.${item}`),
                value: item,
              }))}
              onChange={setFormat}
            />
            <SelectField
              label={t('vehicle.fuel.displayUnit')}
              value={displayVolumeUnit}
              options={[
                { label: t('vehicle.vehicle.liters'), value: 'L' },
                { label: t('vehicle.vehicle.gallons'), value: 'gal' },
              ]}
              onChange={setDisplayVolumeUnit}
            />
            <SelectField<number>
              label={t('vehicle.fuel.decimals')}
              value={displayDecimals}
              options={[1, 2, 3, 4, 5, 6].map((value) => ({
                label: String(value),
                value,
              }))}
              onChange={setDisplayDecimals}
              hint={t('vehicle.fuel.decimalsHint')}
            />
            <SwitchField
              label={t('vehicle.fuel.trimZeros')}
              value={trimZeros}
              onChange={setTrimZeros}
              tooltip={{
                title: t('vehicle.fuel.trimZeros'),
                body: t('vehicle.fuel.trimZerosHint'),
              }}
            />
            <SelectField
              label={t('vehicle.fuel.filter.title')}
              value={groupFilterMode}
              options={[
                { label: t('vehicle.fuel.filter.all'), value: 'all' },
                { label: t('vehicle.fuel.filter.active'), value: 'active' },
                { label: t('vehicle.fuel.filter.groups'), value: 'groups' },
              ]}
              onChange={setGroupFilterMode}
            />
            {groupFilterMode === 'active' && !group ? (
              <InlineMessage
                variant='warning'
                message={t('vehicle.fuel.filter.noActiveGroup')}
              />
            ) : null}
            {groupFilterMode === 'groups' ? (
              <>
                <TextField
                  label={t('vehicle.fuel.filter.year')}
                  value={filterYear}
                  onChangeText={setFilterYear}
                  maxLength={4}
                  keyboardType='numeric'
                />
                <MultiSelectField<number>
                  label={t('vehicle.fuel.filter.selectGroups')}
                  values={selectedGroupIds}
                  options={availableGroups.flatMap((item) =>
                    item.id == null
                      ? []
                      : [
                          {
                            label: `${item.group_name} (${periodLabel(item)})`,
                            value: item.id,
                          },
                        ]
                  )}
                  onChange={setSelectedGroupIds}
                  placeholder={t('vehicle.fuel.filter.placeholder')}
                  searchable
                  doneLabel={t('vehicle.fuel.filter.done')}
                />
              </>
            ) : null}
            {groupFilterMode !== 'all' ? (
              <AppText variant='caption' color='muted'>
                {t('vehicle.fuel.filter.unlinkedHint')}
              </AppText>
            ) : null}
          </Stack>
        </SectionCard>

        <SectionCard title={t('vehicle.stats.title')}>
          <Stack gap='sm'>
            <Row wrap gap='xs'>
              <Badge
                label={`${t('vehicle.stats.totalSpent')}: ${formatMoneyWithSymbolPrecision(
                  visibleSummary.totalSpentCents,
                  displayDecimals,
                  trimZeros
                )}`}
                tone='neutral'
                style={styles.summaryPill}
              />
              <Badge
                label={`${t('vehicle.stats.averageConsumption')}: ${formatDecimal(
                  summaryConsumption,
                  displayDecimals,
                  trimZeros
                )} ${consumptionUnits(format)}`}
                tone='success'
                style={styles.summaryPill}
              />
              {visibleSummary.distanceKm > 0 ? (
                <Badge
                  label={`${t('vehicle.fuel.distanceTraveled')}: ${formatDecimal(
                    fromKm(visibleSummary.distanceKm, summaryDistanceUnit),
                    displayDecimals,
                    trimZeros
                  )} ${summaryDistanceLabel}`}
                  tone='info'
                  style={styles.summaryPill}
                />
              ) : null}
              {summaryCostPerDistance != null ? (
                <Badge
                  label={`${t('vehicle.fuel.costPerDistance')}: ${formatMoneyWithSymbolPrecision(
                    summaryCostPerDistance * 100,
                    displayDecimals,
                    trimZeros
                  )} / ${summaryDistanceLabel}`}
                  tone='neutral'
                />
              ) : null}
              {summaryAveragePrice != null ? (
                <Badge
                  label={`${t('vehicle.fuel.averagePrice')}: ${formatMoneyWithSymbolPrecision(
                    summaryAveragePrice * 100,
                    displayDecimals,
                    trimZeros
                  )} / ${displayVolumeUnit}`}
                  tone='neutral'
                />
              ) : null}
              {visibleSummary.totalCostCents > 0 ? (
                <Badge
                  label={`${t('vehicle.fuel.totalCost')}: ${formatMoneyWithSymbolPrecision(
                    visibleSummary.totalCostCents,
                    displayDecimals,
                    trimZeros
                  )}`}
                  tone='primary'
                  style={styles.summaryPill}
                />
              ) : null}
            </Row>
            <AppText variant='caption' color='muted'>
              {t('vehicle.stats.hint')}
            </AppText>
          </Stack>
        </SectionCard>

        <FeatureGate feature='charts'>
        <ChartSection
          title={t('vehicle.chart.title')}
          chartKeys={[
            'vehicle.fuel.consumption',
            'vehicle.fuel.volume',
            'vehicle.fuel.price',
            'vehicle.fuel.totalSpend',
            'vehicle.fuel.comparison',
          ]}
        >
          {consumptionChart ? (
            <ChartCard
              chartKey='vehicle.fuel.consumption'
              title={`${t('vehicle.chart.consumption')} (${consumptionUnits(format)})`}
              spec={consumptionChart}
              height={260}
              defaultCollapsed
              empty={<AppText color='muted'>{t('vehicle.chart.noData')}</AppText>}
            />
          ) : null}

          {volumeChart ? (
            <ChartCard
              chartKey='vehicle.fuel.volume'
              title={`${t('vehicle.chart.volume')} (${displayVolumeLabel})`}
              spec={volumeChart}
              height={240}
              defaultCollapsed
              empty={<AppText color='muted'>{t('vehicle.chart.noData')}</AppText>}
            />
          ) : null}

          {priceChart ? (
            <ChartCard
              chartKey='vehicle.fuel.price'
              title={`${t('vehicle.chart.price')} ($/${displayVolumeUnit})`}
              spec={priceChart}
              height={240}
              defaultCollapsed
              empty={<AppText color='muted'>{t('vehicle.chart.noData')}</AppText>}
            />
          ) : null}

          {totalSpendChart ? (
            <ChartCard
              chartKey='vehicle.fuel.totalSpend'
              title={t('vehicle.chart.totalSpent')}
              spec={totalSpendChart}
              height={240}
              defaultCollapsed
              empty={<AppText color='muted'>{t('vehicle.chart.noData')}</AppText>}
            />
          ) : null}

          {comparisonChart ? (
            <ChartCard
              chartKey='vehicle.fuel.comparison'
              title={t('vehicle.chart.comparison')}
              subtitle={
                mobilityMode === 'real'
                  ? t('vehicle.chart.realHint')
                  : t('vehicle.chart.indexHint')
              }
              spec={comparisonChart}
              height={260}
              defaultCollapsed
              actions={
                <Row gap='sm' wrap>
                  <Button
                    label={t('vehicle.chart.modeIndex')}
                    size='sm'
                    variant={mobilityMode === 'index' ? 'primary' : 'outline'}
                    onPress={() => setMobilityMode('index')}
                  />
                  <Button
                    label={t('vehicle.chart.modeReal')}
                    size='sm'
                    variant={mobilityMode === 'real' ? 'primary' : 'outline'}
                    onPress={() => setMobilityMode('real')}
                  />
                </Row>
              }
              empty={<AppText color='muted'>{t('vehicle.chart.noData')}</AppText>}
            />
          ) : null}
        </ChartSection>
        </FeatureGate>

        {loading && entries.length === 0 ? (
          <LoadingState message={t('vehicle.fuel.title')} />
        ) : entries.length === 0 ? (
          <EmptyState
            title={t('vehicle.fuel.empty')}
            icon={<MaterialIcons name='local-gas-station' size={28} color={colors.textMuted} />}
          />
        ) : (
          <Stack gap='md'>
          <SectionCard
            title={t('vehicle.history.title')}
            padded={false}
            action={
              <Button
                label={
                  compareMode
                    ? t('vehicle.fuel.comparison.cancel')
                    : t('vehicle.fuel.comparison.action')
                }
                size='sm'
                variant='outline'
                onPress={() => {
                  if (compareMode) {
                    cancelSelection();
                  } else {
                    setCompareMode(true);
                  }
                }}
              />
            }
          >
            {visibleSegments.length === 0 ? (
              <AppText color='muted' style={{ padding: spacing.md }}>
                {t('vehicle.fuel.filter.empty')}
              </AppText>
            ) : null}
            {visibleSegments
              .slice()
              .reverse()
              .map((segment) => {
                const value = selectConsumption(segment.metrics, format);
                const startDate = formatDate(segment.startEntry.date);
                const endDate = formatDate(segment.endEntry.date);
                const title =
                  segment.status === 'complete'
                    ? `${startDate} → ${endDate}`
                    : segment.status === 'in_progress'
                      ? t('vehicle.fuel.segmentSince', { date: startDate })
                      : t('vehicle.fuel.segmentNoBaseline');
                const badgeLabel =
                  segment.status === 'complete'
                    ? t('vehicle.fuel.segmentComplete')
                    : segment.status === 'in_progress'
                      ? t('vehicle.fuel.segmentInProgress')
                      : t('vehicle.fuel.segmentNoBaseline');
                const badgeTone =
                  segment.status === 'complete'
                    ? 'success'
                    : segment.status === 'in_progress'
                      ? 'warning'
                      : 'neutral';
                const fillCount =
                  segment.status === 'complete'
                    ? segment.entries.filter(
                        (item) => item.entry.id !== segment.startEntry.id
                      ).length
                    : segment.entries.length;
                const detail =
                  segment.status === 'complete'
                    ? t('vehicle.fuel.fillUps', { count: fillCount })
                    : segment.status === 'in_progress'
                      ? t('vehicle.fuel.accumulating')
                      : t('vehicle.fuel.segmentNoBaselineHint');
                const distanceUnit = consumptionDistanceUnit(format);
                const distanceLabel =
                  distanceUnit === 'km'
                    ? t('vehicle.vehicle.kilometers')
                    : t('vehicle.vehicle.miles');
                const totalDistance = fromKm(
                  segmentDistanceKm(segment),
                  distanceUnit
                );
                const costPerDistance =
                  segment.metrics != null
                    ? distanceUnit === 'km'
                      ? segment.metrics.costPerKm
                      : segment.metrics.costPerMi
                    : null;
                const averagePrice =
                  segment.metrics != null
                    ? displayVolumeUnit === 'L'
                      ? segment.metrics.pricePerL
                      : segment.metrics.pricePerGal
                    : null;
                const totalCost = segmentCostCents(segment);

                return (
                  <Surface key={segment.id} variant='outlined' padding='none'>
                    <View style={styles.segmentHeader}>
                      <Row justify='space-between' align='flex-start' gap='sm'>
                        <Stack gap='xxs' style={{ flex: 1 }}>
                          <AppText variant='subtitle'>{title}</AppText>
                          <AppText variant='caption' color='muted'>
                            {detail}
                          </AppText>
                          {totalDistance > 0 ? (
                            <AppText variant='caption' color='muted'>
                              {t('vehicle.fuel.distanceTraveled')}:{' '}
                              {formatDecimal(
                                totalDistance,
                                displayDecimals,
                                trimZeros
                              )}{' '}
                              {distanceLabel}
                            </AppText>
                          ) : null}
                          {costPerDistance != null ? (
                            <AppText variant='caption' color='muted'>
                              {t('vehicle.fuel.costPerDistance')}:{' '}
                              {formatMoneyWithSymbolPrecision(
                                costPerDistance * 100,
                                displayDecimals,
                                trimZeros
                              )}{' '}
                              / {distanceLabel}
                            </AppText>
                          ) : null}
                          {averagePrice != null ? (
                            <AppText variant='caption' color='muted'>
                              {t('vehicle.fuel.averagePrice')}:{' '}
                              {formatMoneyWithSymbolPrecision(
                                averagePrice * 100,
                                displayDecimals,
                                trimZeros
                              )}{' '}
                              / {displayVolumeUnit}
                            </AppText>
                          ) : null}
                          {totalCost > 0 ? (
                            <AppText variant='caption' color='muted'>
                              {t('vehicle.fuel.totalCost')}:{' '}
                              {formatMoneyWithSymbolPrecision(
                                totalCost,
                                displayDecimals,
                                trimZeros
                              )}
                            </AppText>
                          ) : null}
                        </Stack>
                        <Stack gap='xs' align='flex-end'>
                          {compareMode ? (
                            <Pressable
                              onPress={() => toggleSegment(segment.id)}
                              accessibilityRole='button'
                              accessibilityState={{
                                selected: selectedSegmentIds.includes(
                                  segment.id
                                ),
                              }}
                            >
                              <MaterialIcons
                                name={
                                  selectedSegmentIds.includes(segment.id)
                                    ? 'check-box'
                                    : 'check-box-outline-blank'
                                }
                                size={24}
                                color={
                                  selectedSegmentIds.includes(segment.id)
                                    ? colors.primary
                                    : colors.textMuted
                                }
                              />
                            </Pressable>
                          ) : null}
                          <Badge
                            label={badgeLabel}
                            tone={badgeTone}
                            size='sm'
                          />
                        </Stack>
                      </Row>
                    </View>
                    {[...segment.entries].reverse().map((analysis, index) => {
                      const entry = analysis.entry as VehicleFuelEntryView;
                      const effectiveOdometer =
                        entry.id != null
                          ? inferredOdometers.get(entry.id)
                          : undefined;
                      const isBaseline = Boolean(entry.is_baseline);
                      const isFull = Boolean(entry.is_full_tank ?? 1);
                      const distanceLabel =
                        entry.distance_unit === 'km'
                          ? t('vehicle.vehicle.kilometers')
                          : t('vehicle.vehicle.miles');
                      const entryVolume =
                        entry.volume != null
                          ? convertVolume(
                              entry.volume,
                              volumeUnitOf(entry.volume_unit),
                              displayVolumeUnit
                            )
                          : null;
                      return (
                        <ListItem
                          key={entry.id ?? `${segment.id}-${index}`}
                          title={formatDate(entry.date)}
                          subtitle={
                            isBaseline
                              ? `${t('vehicle.fuel.baselineBadge')} · ${formatDecimal(
                                  entry.odometer ?? 0,
                                  displayDecimals,
                                  trimZeros
                                )} ${distanceLabel}`
                              : `${formatDecimal(
                                  entryVolume,
                                  displayDecimals,
                                  trimZeros
                                )} ${displayVolumeLabel} · ${formatMoneyWithSymbolPrecision(
                                  entry.total_cost ?? 0,
                                  displayDecimals,
                                  trimZeros
                                )}${entry.station ? ` · ${entry.station}` : ''}${
                                  effectiveOdometer != null &&
                                  (entry.odometer_source === 'inferred' ||
                                    entry.odometer == null)
                                    ? ` · ≈ ${formatDecimal(
                                        effectiveOdometer,
                                        displayDecimals,
                                        trimZeros
                                      )} ${distanceLabel}`
                                    : ''
                                }`
                          }
                          leading={
                            <MaterialIcons
                              name={
                                isBaseline
                                  ? 'speed'
                                  : 'local-gas-station'
                              }
                              size={20}
                              color={colors.chartPlanned}
                            />
                          }
                          trailing={
                            <Stack gap='xxs' align='flex-end'>
                              {segment.status === 'complete' &&
                              entry.id === segment.endEntry.id &&
                              !isBaseline ? (
                                <AppText variant='caption' color='muted'>
                                  {value != null
                                    ? `${formatDecimal(
                                        value,
                                        displayDecimals,
                                        trimZeros
                                      )} ${consumptionUnits(format)}`
                                    : t('vehicle.stats.noData')}
                                </AppText>
                              ) : null}
                              <Badge
                                label={
                                  isBaseline
                                    ? t('vehicle.fuel.baselineBadge')
                                    : isFull
                                      ? t('vehicle.fuel.fullTank')
                                      : t('vehicle.fuel.partialTank')
                                }
                                tone={
                                  isBaseline
                                    ? 'info'
                                    : isFull
                                      ? 'success'
                                      : 'warning'
                                }
                                size='sm'
                              />
                              {!isBaseline ? (
                                <Badge
                                  label={
                                    entry.record_id
                                      ? t('vehicle.records.linked')
                                      : t('vehicle.fuel.recordUnlinked')
                                  }
                                  tone={entry.record_id ? 'success' : 'neutral'}
                                  size='sm'
                                />
                              ) : null}
                            </Stack>
                          }
                          onPress={() => {
                            setSelected(entry);
                            setFormVisible(true);
                          }}
                          showDivider={index < segment.entries.length - 1}
                        />
                      );
                    })}
                  </Surface>
                );
              })}
          </SectionCard>
          </Stack>
        )}
      </Stack>
      </MoneySourceProvider>

      <FuelSegmentComparison
        visible={comparisonVisible}
        rows={comparisonRows}
        format={format}
        volumeUnit={displayVolumeUnit}
        decimals={displayDecimals}
        trimZeros={trimZeros}
        onClose={() => setComparisonVisible(false)}
      />

      <FuelEntryForm
        visible={formVisible}
        vehicle={vehicle}
        entry={selected}
        isFirstEntry={entries.length === 0}
        onClose={() => setFormVisible(false)}
        onSaved={() => {
          setRefreshKey((value) => value + 1);
          if (group?.id) {
            refreshGroupData(group.id).catch((cause) => {
              if (__DEV__) console.warn('[fuel] group refresh failed', cause);
            });
          }
          refreshWidgets();
        }}
      />
    </Screen>
    {compareMode ? (
      <View
        pointerEvents='box-none'
        style={[styles.floatingBar, { bottom: insets.bottom + spacing.md }]}
      >
        <Surface variant='raised' padding='sm'>
          <Stack gap='xs'>
            <Row gap='sm'>
              <Button
                label={`${t('vehicle.fuel.comparison.action')}${
                  selectedSegmentIds.length > 0
                    ? ` (${selectedSegmentIds.length})`
                    : ''
                }`}
                onPress={() => setComparisonVisible(true)}
                disabled={selectedSegmentIds.length < 2}
                style={styles.footerButton}
              />
              <Button
                label={t('vehicle.fuel.comparison.cancel')}
                variant='outline'
                onPress={cancelSelection}
                style={styles.footerButton}
              />
            </Row>
            {selectedSegmentIds.length < 2 ? (
              <AppText variant='caption' color='muted' align='center'>
                {t('vehicle.fuel.comparison.notEnough')}
              </AppText>
            ) : null}
          </Stack>
        </Surface>
      </View>
    ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  floatingBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 20,
  },
  footerButton: { flex: 1 },
  summaryPill: { maxWidth: '100%' },
  segmentHeader: { padding: spacing.md },
});

export default FuelScreen;
