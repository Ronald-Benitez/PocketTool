import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import type {
  ScenarioOrigin,
  SegmentComparisonPreset,
  SegmentComparisonRow,
  SegmentScenarioInputs,
  SegmentSimulationMode,
  SimulationSource,
} from '@/src/domain/vehicle/comparison';
import {
  rankSegmentRows,
  scenarioPresetInputs,
  simulateSegment,
  simulateSegmentScenario,
} from '@/src/domain/vehicle/comparison';
import type {
  ConsumptionFormat,
  VolumeUnit,
} from '@/src/domain/vehicle/types';
import {
  consumptionDistanceUnit,
  consumptionUnits,
  convertPricePerUnit,
  convertVolume,
  fromKm,
  fromKmPerL,
  toKm,
  toKmPerL,
} from '@/src/domain/vehicle/units';
import { useFormatDate } from '@/src/hooks/useFormatDate';
import { useLanguage } from '@/src/lang/LanguageContext';
import {
  formatDecimal,
  formatMoneyWithSymbolPrecision,
} from '@/src/utils';
import { Button } from '@/src/ui/actions/Button';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { SelectField } from '@/src/ui/forms/SelectField';
import { TextField } from '@/src/ui/forms/TextField';
import { InfoHint } from '@/src/ui/overlays/InfoHint';
import { Modal } from '@/src/ui/overlays/Modal';
import { AppText } from '@/src/ui/primitives/AppText';
import { Divider } from '@/src/ui/primitives/Divider';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { spacing } from '@/src/ui/theme/tokens';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

const LABEL_WIDTH = 128;
const COLUMN_WIDTH = 92;

type ScenarioMetricKey = 'distance' | 'consumption' | 'price';
type PresetKey = SegmentComparisonPreset | 'custom';

type FuelSegmentComparisonProps = {
  visible: boolean;
  rows: SegmentComparisonRow[];
  format: ConsumptionFormat;
  volumeUnit: VolumeUnit;
  decimals: number;
  trimZeros: boolean;
  onClose: () => void;
};

const segmentLetter = (index: number) => String.fromCharCode(65 + index);

const convertPrice = (pricePerL: number | null, volumeUnit: VolumeUnit) =>
  pricePerL != null ? convertPricePerUnit(pricePerL, 'L', volumeUnit) : null;



export const FuelSegmentComparison = ({
  visible,
  rows,
  format,
  volumeUnit,
  decimals,
  trimZeros,
  onClose,
}: FuelSegmentComparisonProps) => {
  const { t } = useLanguage();
  const { formatDate } = useFormatDate();
  const { colors } = useTheme();
  const [referenceId, setReferenceId] = useState<number | null>(null);
  const [targetId, setTargetId] = useState<number | null>(null);
  const [preset, setPreset] = useState<PresetKey>('sameDistance');
  const [customInputs, setCustomInputs] =
    useState<SegmentScenarioInputs | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [manualText, setManualText] = useState<
    Record<ScenarioMetricKey, string>
  >({ distance: '', consumption: '', price: '' });
  const formatters = useMemo(
    () => ({
      money: (
        cents: number | null | undefined,
        precision = decimals
      ) => formatMoneyWithSymbolPrecision(cents, precision, trimZeros),
      number: (
        value: number | null | undefined,
        precision = decimals
      ) => formatDecimal(value, precision, trimZeros),
    }),
    [decimals, trimZeros]
  );

  const ranks = useMemo(() => rankSegmentRows(rows, format), [rows, format]);
  const distanceUnit = consumptionDistanceUnit(format);
  const distanceLabel =
    distanceUnit === 'km'
      ? t('vehicle.vehicle.kilometers')
      : t('vehicle.vehicle.miles');
  const volumeLabel =
    volumeUnit === 'L'
      ? t('vehicle.vehicle.liters')
      : t('vehicle.vehicle.gallons');
  const letterOf = (id: number | null | undefined) => {
    const index = rows.findIndex((row) => row.id === id);
    return index >= 0 ? segmentLetter(index) : '';
  };

  const metrics = useMemo(
    () => [
      {
        key: 'distance',
        label: t('vehicle.fuel.distanceTraveled'),
        best: null as number | null,
        value: (row: SegmentComparisonRow) =>
          `${formatters.number(fromKm(row.distanceKm, distanceUnit), decimals)} ${distanceLabel}`,
      },
      {
        key: 'consumption',
        label: t('vehicle.fuel.consumption'),
        best: ranks.bestConsumption,
        value: (row: SegmentComparisonRow) =>
          row.consumption != null
            ? `${formatters.number(row.consumption, decimals)} ${consumptionUnits(format)}`
            : null,
      },
      {
        key: 'price',
        label: t('vehicle.fuel.averagePrice'),
        best: ranks.lowestPrice,
        value: (row: SegmentComparisonRow) => {
          const price = convertPrice(row.pricePerL, volumeUnit);
          return price != null
            ? `${formatters.money(price * 100, decimals)} /${volumeUnit}`
            : null;
        },
      },
      {
        key: 'total',
        label: t('vehicle.fuel.totalCost'),
        best: null,
        value: (row: SegmentComparisonRow) =>
          formatters.money(row.totalCostCents, decimals),
      },
      {
        key: 'costDistance',
        label: t('vehicle.fuel.costPerDistance'),
        best: ranks.lowestCostPerDistance,
        value: (row: SegmentComparisonRow) => {
          if (row.costPerKm == null) return null;
          const value =
            distanceUnit === 'km' ? row.costPerKm : row.costPerKm * 1.609344;
          return `${formatters.money(value * 100, decimals)} /${distanceLabel}`;
        },
      },
      {
        key: 'volume',
        label: t('vehicle.fuel.volume'),
        best: null,
        value: (row: SegmentComparisonRow) =>
          `${formatters.number(convertVolume(row.volumeL, 'L', volumeUnit), decimals)} ${volumeLabel}`,
      },
    ],
    [
      decimals,
      distanceLabel,
      distanceUnit,
      format,
      formatters,
      ranks,
      t,
      volumeLabel,
      volumeUnit,
    ]
  );

  const usable = rows.filter(
    (row) => row.kmPerL != null && row.pricePerL != null
  );
  const reference =
    usable.find((row) => row.id === referenceId) ?? usable[0] ?? null;
  const target =
    usable.find((row) => row.id === targetId && row.id !== reference?.id) ??
    usable.find((row) => row.id !== reference?.id) ??
    null;
  const presetInputs = useMemo(
    () =>
      preset !== 'sameSpend' && preset !== 'custom'
        ? scenarioPresetInputs(preset)
        : null,
    [preset]
  );
  const scenarioInputs = preset === 'custom' ? customInputs : presetInputs;
  const scenario =
    reference && target && scenarioInputs
      ? simulateSegmentScenario({ reference, target, inputs: scenarioInputs })
      : null;

  const simulationMode: SegmentSimulationMode =
    preset === 'sameConsumption'
      ? 'sameConsumption'
      : preset === 'sameSpend'
        ? 'sameSpend'
        : 'sameDistance';
  const simulation =
    reference && target
      ? simulateSegment({ reference, target, mode: simulationMode })
      : null;
  const options = usable.map((row) => ({
    label: `${letterOf(row.id)} · ${formatDate(row.startDate)}`,
    value: row.id,
  }));
  const presets: { key: PresetKey; label: string }[] = [
    {
      key: 'sameDistance',
      label: t('vehicle.fuel.comparison.sameDistance'),
    },
    {
      key: 'sameConsumption',
      label: t('vehicle.fuel.comparison.sameConsumption'),
    },
    { key: 'sameSpend', label: t('vehicle.fuel.comparison.sameSpend') },
    {
      key: 'sameDistancePriceB',
      label: t('vehicle.fuel.comparison.sameDistancePriceB'),
    },
    {
      key: 'distanceAConsumptionB',
      label: t('vehicle.fuel.comparison.distanceAConsumptionB'),
    },
  ];

  const sourceLetter = (source: SimulationSource | null) => {
    if (source === 'reference') return letterOf(reference?.id);
    if (source === 'target') return letterOf(target?.id);
    return null;
  };
  const withSource = (
    value: string,
    source: SimulationSource | null
  ) => {
    const letter = sourceLetter(source);
    return letter ? `${value} · ${letter}` : value;
  };
  const originLetter = (origin: ScenarioOrigin) =>
    origin === 'manual'
      ? t('vehicle.fuel.comparison.manualLetter')
      : letterOf(origin === 'reference' ? reference?.id : target?.id);
  const scenarioHint =
    preset === 'sameSpend'
      ? t('vehicle.fuel.comparison.scenarioSpendHint')
      : t('vehicle.fuel.comparison.builderHint');
  const baseCostSource: SimulationSource =
    simulationMode === 'sameDistance' ? 'reference' : 'target';
  const baseCostLetter = sourceLetter(baseCostSource) ?? '';
  const baseDistanceLetter = sourceLetter('target') ?? '';

  const displayMetric = (
    key: ScenarioMetricKey,
    value: number | null | undefined
  ) => {
    if (value == null) return null;
    if (key === 'distance') return fromKm(value, distanceUnit);
    if (key === 'price') return convertPricePerUnit(value, 'L', volumeUnit);
    if (key === 'consumption') return fromKmPerL(value, format);
    return value;
  };

  const resolvedMetric = (
    key: ScenarioMetricKey,
    origin: ScenarioOrigin
  ) => {
    const row =
      origin === 'reference'
        ? reference
        : origin === 'target'
          ? target
          : null;
    if (!row) return null;
    if (key === 'distance') return row.distanceKm;
    if (key === 'consumption') return row.kmPerL;
    return row.pricePerL;
  };

  const changeOrigin = (key: ScenarioMetricKey, origin: ScenarioOrigin) => {
    if (!scenarioInputs) return;
    const current = scenarioInputs[key];
    if (origin === 'manual' && current.origin !== 'manual') {
      const fallback = displayMetric(key, resolvedMetric(key, current.origin));
      setManualText((texts) =>
        texts[key] === '' && fallback != null
          ? { ...texts, [key]: String(fallback) }
          : texts
      );
    }
    setCustomInputs({ ...scenarioInputs, [key]: { ...current, origin } });
    setPreset('custom');
  };

  const changeManualValue = (key: ScenarioMetricKey, text: string) => {
    setManualText((texts) => ({ ...texts, [key]: text }));
    if (!scenarioInputs) return;
    const normalized = text.replace(',', '.').trim();
    const parsed = normalized === '' ? null : Number(normalized);
    const value =
      parsed == null || !Number.isFinite(parsed)
        ? null
        : key === 'distance'
          ? toKm(parsed, distanceUnit)
          : key === 'price'
            ? convertPricePerUnit(parsed, volumeUnit, 'L')
            : toKmPerL(parsed, format);
    setCustomInputs({
      ...scenarioInputs,
      [key]: { ...scenarioInputs[key], origin: 'manual', value },
    });
    setPreset('custom');
  };

  const originOptions = [
    {
      label: letterOf(reference?.id) || 'A',
      value: 'reference' as ScenarioOrigin,
    },
    {
      label: letterOf(target?.id) || 'B',
      value: 'target' as ScenarioOrigin,
    },
    {
      label: t('vehicle.fuel.comparison.manual'),
      value: 'manual' as ScenarioOrigin,
    },
  ];

  const builderRows: {
    key: ScenarioMetricKey;
    label: string;
    unit: string;
  }[] = [
    {
      key: 'distance',
      label: t('vehicle.fuel.comparison.builderDistance'),
      unit: distanceLabel,
    },
    {
      key: 'consumption',
      label: t('vehicle.fuel.comparison.builderConsumption'),
      unit: consumptionUnits(format),
    },
    {
      key: 'price',
      label: t('vehicle.fuel.comparison.builderPrice'),
      unit: `/${volumeUnit}`,
    },
  ];

  const renderScenarioDifference = (
    difference: number | null,
    letter: string
  ) => {
    if (difference == null) return null;
    const sign = difference > 0 ? '+' : difference < 0 ? '−' : '';
    return (
      <Row justify='space-between'>
        <AppText variant='caption' color='muted'>
          {t('vehicle.fuel.comparison.differenceAgainstBase', { letter })}
        </AppText>
        <AppText
          color={
            difference > 0 ? 'danger' : difference < 0 ? 'success' : 'muted'
          }
        >
          {`${sign}${formatters.money(Math.abs(difference), decimals)}`}
        </AppText>
      </Row>
    );
  };

  const renderCostDifference = () => {
    if (!simulation) return null;
    if (
      simulation.mode === 'sameDistance' &&
      simulation.equivalentDifferenceCents != null
    ) {
      const difference = simulation.equivalentDifferenceCents;
      const key =
        difference === 0
          ? 'vehicle.fuel.comparison.equivalentSame'
          : difference > 0
            ? 'vehicle.fuel.comparison.equivalentMore'
            : 'vehicle.fuel.comparison.equivalentLess';
      return (
        <Stack gap='xxs'>
          <AppText variant='caption' color='muted'>
            {t('vehicle.fuel.comparison.equivalentDifference')}
          </AppText>
          <AppText>
            {t(key, {
              reference: letterOf(reference?.id),
              target: letterOf(target?.id),
              amount: formatters.money(Math.abs(difference), decimals),
            })}
          </AppText>
        </Stack>
      );
    }
    if (simulation.differenceCents == null) return null;
    const saving = simulation.differenceCents <= 0;
    return (
      <Row justify='space-between'>
        <AppText variant='caption' color='muted'>
          {saving
            ? t('vehicle.fuel.comparison.saving')
            : t('vehicle.fuel.comparison.overcost')}
        </AppText>
        <AppText color={saving ? 'success' : 'danger'}>
          {formatters.money(Math.abs(simulation.differenceCents), decimals)}
        </AppText>
      </Row>
    );
  };

  const renderDistanceDifference = () => {
    if (!simulation || simulation.differenceDistanceKm == null) return null;
    const farther = simulation.differenceDistanceKm >= 0;
    const distance = fromKm(
      Math.abs(simulation.differenceDistanceKm),
      distanceUnit
    );
    return (
      <Row justify='space-between'>
        <AppText variant='caption' color='muted'>
          {farther
            ? t('vehicle.fuel.comparison.extraDistance')
            : t('vehicle.fuel.comparison.missingDistance')}
        </AppText>
        <AppText color={farther ? 'success' : 'danger'}>
          {`${formatters.number(distance, decimals)} ${distanceLabel}`}
        </AppText>
      </Row>
    );
  };

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={t('vehicle.fuel.comparison.title')}
      closeLabel={t('vehicle.actions.cancel')}
      scrollable
      footer={
        <View style={styles.footer}>
          <Button
            label={t('vehicle.actions.cancel')}
            variant='outline'
            onPress={onClose}
            style={styles.footerButton}
          />
        </View>
      }
    >
      <Stack gap='md'>
        <AppText variant='caption' color='muted'>
          {t('vehicle.fuel.comparison.hint')}
        </AppText>
        {rows.length < 2 ? (
          <InlineMessage
            variant='info'
            message={t('vehicle.fuel.comparison.notEnough')}
          />
        ) : (
          <>
            <Row justify='space-between' align='center'>
              <AppText variant='subtitle'>
                {t('vehicle.fuel.comparison.tableTitle')}
              </AppText>
              <InfoHint
                title={t('vehicle.fuel.comparison.tableHintTitle')}
                body={t('vehicle.fuel.comparison.tableHintBody')}
              />
            </Row>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View>
                <View style={styles.row}>
                  <AppText
                    variant='caption'
                    color='muted'
                    style={{ width: LABEL_WIDTH }}
                  >
                    {t('vehicle.fuel.comparison.metric')}
                  </AppText>
                  {rows.map((row, index) => (
                    <View key={row.id} style={{ width: COLUMN_WIDTH }}>
                      <AppText variant='caption' align='center' weight='600'>
                        {segmentLetter(index)}
                      </AppText>
                      <AppText variant='caption' color='muted' align='center'>
                        {formatDate(row.startDate)}
                      </AppText>
                    </View>
                  ))}
                </View>
                {metrics.map((metric) => (
                  <View key={metric.key} style={styles.row}>
                    <AppText
                      variant='caption'
                      style={{ width: LABEL_WIDTH }}
                      numberOfLines={2}
                    >
                      {metric.label}
                    </AppText>
                    {rows.map((row) => {
                      const value = metric.value(row);
                      const isBest = metric.best != null && metric.best === row.id;
                      return (
                        <View
                          key={row.id}
                          style={[
                            styles.cell,
                            {
                              borderColor: isBest
                                ? colors.primary
                                : colors.border,
                              backgroundColor: isBest
                                ? colors.chipBg
                                : 'transparent',
                            },
                          ]}
                        >
                          <AppText
                            variant='caption'
                            align='center'
                            color={isBest ? 'primary' : 'default'}
                          >
                            {value ?? '—'}
                          </AppText>
                          {isBest ? (
                            <AppText
                              variant='caption'
                              align='center'
                              color='primary'
                            >
                              {t('vehicle.fuel.comparison.best')}
                            </AppText>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
            </ScrollView>
            <AppText variant='caption' color='muted'>
              {t('vehicle.fuel.comparison.bestLegend')}
            </AppText>
            <AppText variant='caption' color='muted'>
              {t('vehicle.fuel.comparison.precisionNote')}
            </AppText>

            <Divider />

            <Row justify='space-between' align='center'>
              <AppText variant='subtitle'>
                {t('vehicle.fuel.comparison.scenario')}
              </AppText>
              <InfoHint
                title={t('vehicle.fuel.comparison.scenarioHintTitle')}
                body={scenarioHint}
              />
            </Row>
            {usable.length < 2 ? (
              <InlineMessage
                variant='info'
                message={t('vehicle.fuel.comparison.notEnough')}
              />
            ) : (
              <>
                <Row gap='sm'>
                  <SelectField
                    label={t('vehicle.fuel.comparison.reference')}
                    value={reference?.id ?? null}
                    options={options}
                    onChange={(value) => setReferenceId(value)}
                    containerStyle={styles.select}
                  />
                  <SelectField
                    label={t('vehicle.fuel.comparison.target')}
                    value={target?.id ?? null}
                    options={options}
                    onChange={(value) => setTargetId(value)}
                    containerStyle={styles.select}
                  />
                </Row>
                <Row gap='sm' wrap>
                  {presets.map((item) => (
                    <Button
                      key={item.key}
                      label={item.label}
                      size='sm'
                      variant={preset === item.key ? 'primary' : 'outline'}
                      onPress={() => setPreset(item.key)}
                    />
                  ))}
                </Row>
                {preset === 'sameSpend' ? (
                  simulation ? (
                  <Surface variant='muted' padding='md'>
                    <Stack gap='xs'>
                      <AppText weight='600'>
                        {t('vehicle.fuel.comparison.calculationTitle')}
                      </AppText>
                      {simulation.distanceSource !== 'estimated' &&
                      simulation.distanceKm != null ? (
                        <Row justify='space-between'>
                          <AppText variant='caption' color='muted'>
                            {t('vehicle.fuel.comparison.inputDistance')}
                          </AppText>
                          <AppText>
                            {withSource(
                              `${formatters.number(
                                fromKm(simulation.distanceKm, distanceUnit),
                                decimals
                              )} ${distanceLabel}`,
                              simulation.distanceSource
                            )}
                          </AppText>
                        </Row>
                      ) : null}
                      {simulation.consumptionKmPerL != null ? (
                        <Row justify='space-between'>
                          <AppText variant='caption' color='muted'>
                            {t('vehicle.fuel.comparison.inputConsumption')}
                          </AppText>
                          <AppText>
                            {withSource(
                              `${formatters.number(
                                simulation.consumptionSource === 'reference'
                                  ? reference?.consumption
                                  : target?.consumption,
                                decimals
                              )} ${consumptionUnits(format)}`,
                              simulation.consumptionSource
                            )}
                          </AppText>
                        </Row>
                      ) : null}
                      {simulation.pricePerL != null ? (
                        <Row justify='space-between'>
                          <AppText variant='caption' color='muted'>
                            {t('vehicle.fuel.comparison.inputPrice')}
                          </AppText>
                          <AppText>
                            {withSource(
                              `${formatters.money(
                                (convertPrice(
                                  simulation.pricePerL,
                                  volumeUnit
                                ) ?? 0) * 100,
                                decimals
                              )} /${volumeUnit}`,
                              simulation.priceSource
                            )}
                          </AppText>
                        </Row>
                      ) : null}
                      {simulation.costSource === 'target' &&
                      simulation.costCents != null ? (
                        <Row justify='space-between'>
                          <AppText variant='caption' color='muted'>
                            {t('vehicle.fuel.comparison.inputCost')}
                          </AppText>
                          <AppText>
                            {withSource(
                              formatters.money(simulation.costCents, decimals),
                              simulation.costSource
                            )}
                          </AppText>
                        </Row>
                      ) : null}
                      {simulation.volumeL != null ? (
                        <Row justify='space-between'>
                          <AppText variant='caption' color='muted'>
                            {t('vehicle.fuel.comparison.volumeResult')}
                          </AppText>
                          <AppText>
                            {`${formatters.number(
                              convertVolume(
                                simulation.volumeL,
                                'L',
                                volumeUnit
                              ),
                              decimals
                            )} ${volumeLabel}`}
                          </AppText>
                        </Row>
                      ) : null}
                      {simulation.costSource === 'estimated' &&
                      simulation.costCents != null ? (
                        <Row justify='space-between'>
                          <AppText variant='caption' color='muted'>
                            {t('vehicle.fuel.comparison.estimatedCost')}
                          </AppText>
                          <AppText>
                            {formatters.money(simulation.costCents, decimals)}
                          </AppText>
                        </Row>
                      ) : null}
                      {simulation.baseCostCents != null ? (
                        <Row justify='space-between'>
                          <AppText variant='caption' color='muted'>
                            {t('vehicle.fuel.comparison.baseCostAt', {
                              letter: baseCostLetter,
                              distance: `${
                                simulation.baseCostDistanceKm != null
                                  ? formatters.number(
                                      fromKm(
                                        simulation.baseCostDistanceKm,
                                        distanceUnit
                                      ),
                                      decimals
                                    )
                                  : ''
                              } ${distanceLabel}`,
                            })}
                          </AppText>
                          <AppText>
                            {formatters.money(simulation.baseCostCents, decimals)}
                          </AppText>
                        </Row>
                      ) : null}
                      {simulation.distanceSource === 'estimated' &&
                      simulation.distanceKm != null ? (
                        <Row justify='space-between'>
                          <AppText variant='caption' color='muted'>
                            {t('vehicle.fuel.comparison.estimatedDistance')}
                          </AppText>
                          <AppText>
                            {`${formatters.number(
                              fromKm(simulation.distanceKm, distanceUnit),
                              decimals
                            )} ${distanceLabel}`}
                          </AppText>
                        </Row>
                      ) : null}
                      {simulation.baseDistanceKm != null ? (
                        <Row justify='space-between'>
                          <AppText variant='caption' color='muted'>
                            {t('vehicle.fuel.comparison.baseDistanceAt', {
                              letter: baseDistanceLetter,
                            })}
                          </AppText>
                          <AppText>
                            {`${formatters.number(
                              fromKm(simulation.baseDistanceKm, distanceUnit),
                              decimals
                            )} ${distanceLabel}`}
                          </AppText>
                        </Row>
                      ) : null}
                      {renderCostDifference()}
                      {renderDistanceDifference()}
                    </Stack>
                  </Surface>
                  ) : (
                    <InlineMessage
                      variant='info'
                      message={t('vehicle.fuel.comparison.noMetrics')}
                    />
                  )
                ) : (
                  <>
                    <Row justify='space-between' align='center'>
                      <AppText variant='subtitle'>
                        {t('vehicle.fuel.comparison.builder')}
                      </AppText>
                      <Button
                        label={
                          builderOpen
                            ? t('vehicle.fuel.comparison.hideBuilder')
                            : t('vehicle.fuel.comparison.showBuilder')
                        }
                        size='sm'
                        variant={builderOpen ? 'primary' : 'outline'}
                        onPress={() => setBuilderOpen((open) => !open)}
                      />
                    </Row>
                    <AppText variant='caption' color='muted'>
                      {t('vehicle.fuel.comparison.builderHint')}
                    </AppText>
                    {builderOpen && scenarioInputs ? (
                      <Stack gap='sm'>
                        {builderRows.map((item) => {
                          const input = scenarioInputs[item.key];
                          return (
                            <Stack key={item.key} gap='xxs'>
                              <AppText variant='caption' color='muted'>
                                {`${item.label} · ${item.unit}`}
                              </AppText>
                              <Row gap='sm'>
                                <SelectField<ScenarioOrigin>
                                  value={input.origin}
                                  options={originOptions}
                                  onChange={(origin) =>
                                    changeOrigin(item.key, origin)
                                  }
                                  containerStyle={styles.select}
                                  accessibilityLabel={item.label}
                                />
                                {input.origin === 'manual' ? (
                                  <TextField
                                    value={manualText[item.key]}
                                    onChangeText={(text) =>
                                      changeManualValue(item.key, text)
                                    }
                                    keyboardType='decimal-pad'
                                    placeholder='0'
                                    containerStyle={styles.select}
                                    accessibilityLabel={`${item.label} ${item.unit}`}
                                  />
                                ) : null}
                              </Row>
                            </Stack>
                          );
                        })}
                      </Stack>
                    ) : null}
                    {scenario ? (
                      <Surface variant='muted' padding='md'>
                        <Stack gap='xs'>
                          <AppText weight='600'>
                            {t('vehicle.fuel.comparison.calculationTitle')}
                          </AppText>
                          <Row justify='space-between'>
                            <AppText variant='caption' color='muted'>
                              {t('vehicle.fuel.comparison.inputDistance')}
                            </AppText>
                            <AppText>
                              {`${formatters.number(
                                fromKm(scenario.distanceKm, distanceUnit),
                                decimals
                              )} ${distanceLabel} · ${originLetter(
                                scenario.distanceOrigin
                              )}`}
                            </AppText>
                          </Row>
                          <Row justify='space-between'>
                            <AppText variant='caption' color='muted'>
                              {t('vehicle.fuel.comparison.inputConsumption')}
                            </AppText>
                            <AppText>
                              {`${formatters.number(
                                fromKmPerL(
                                  scenario.consumptionKmPerL,
                                  format
                                ),
                                decimals
                              )} ${consumptionUnits(format)} · ${originLetter(
                                scenario.consumptionOrigin
                              )}`}
                            </AppText>
                          </Row>
                          <Row justify='space-between'>
                            <AppText variant='caption' color='muted'>
                              {t('vehicle.fuel.comparison.inputPrice')}
                            </AppText>
                            <AppText>
                              {`${formatters.money(
                                (convertPrice(
                                  scenario.pricePerL,
                                  volumeUnit
                                ) ?? 0) * 100,
                                decimals
                              )} /${volumeUnit} · ${originLetter(
                                scenario.priceOrigin
                              )}`}
                            </AppText>
                          </Row>
                          <Row justify='space-between'>
                            <AppText variant='caption' color='muted'>
                              {t('vehicle.fuel.comparison.volumeResult')}
                            </AppText>
                            <AppText>
                              {`${formatters.number(
                                convertVolume(
                                  scenario.volumeL,
                                  'L',
                                  volumeUnit
                                ),
                                decimals
                              )} ${volumeLabel}`}
                            </AppText>
                          </Row>
                          <Row justify='space-between'>
                            <AppText variant='caption' color='muted'>
                              {t('vehicle.fuel.comparison.estimatedCost')}
                            </AppText>
                            <AppText>
                              {formatters.money(scenario.costCents, decimals)}
                            </AppText>
                          </Row>
                          {scenario.base ? (
                            <>
                              <Row justify='space-between'>
                                <AppText variant='caption' color='muted'>
                                  {t('vehicle.fuel.comparison.baseCostAt', {
                                    letter: originLetter(scenario.base.origin),
                                    distance: `${formatters.number(
                                      fromKm(
                                        scenario.base.distanceKm,
                                        distanceUnit
                                      ),
                                      decimals
                                    )} ${distanceLabel}`,
                                  })}
                                </AppText>
                                <AppText>
                                  {scenario.base.costCents != null
                                    ? formatters.money(
                                        scenario.base.costCents,
                                        decimals
                                      )
                                    : '—'}
                                </AppText>
                              </Row>
                              {renderScenarioDifference(
                                scenario.base.differenceCents,
                                originLetter(scenario.base.origin)
                              )}
                            </>
                          ) : null}
                          {scenario.normalizedBases?.map((base) => (
                            <React.Fragment key={base.origin}>
                              <Row justify='space-between'>
                                <AppText variant='caption' color='muted'>
                                  {t('vehicle.fuel.comparison.baseCostAt', {
                                    letter: originLetter(base.origin),
                                    distance: `${formatters.number(
                                      fromKm(base.distanceKm, distanceUnit),
                                      decimals
                                    )} ${distanceLabel}`,
                                  })}
                                </AppText>
                                <AppText>
                                  {base.costCents != null
                                    ? formatters.money(
                                        base.costCents,
                                        decimals
                                      )
                                    : '—'}
                                </AppText>
                              </Row>
                              {renderScenarioDifference(
                                base.differenceCents,
                                originLetter(base.origin)
                              )}
                            </React.Fragment>
                          ))}
                        </Stack>
                      </Surface>
                    ) : (
                      <InlineMessage
                        variant='info'
                        message={t(
                          'vehicle.fuel.comparison.noScenarioMetrics'
                        )}
                      />
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </Stack>
    </Modal>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    marginBottom: spacing.xxs,
  },
  cell: {
    width: COLUMN_WIDTH,
    minHeight: 40,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 4,
  },
  select: { flex: 1 },
  footer: { flex: 1, flexDirection: 'row' },
  footerButton: { flex: 1 },
});
