import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import type {
  SegmentComparisonRow,
  SegmentSimulationMode,
  SimulationSource,
} from '@/src/domain/vehicle/comparison';
import {
  rankSegmentRows,
  simulateSegment,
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
  const [mode, setMode] = useState<SegmentSimulationMode>('sameDistance');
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
  const simulation =
    reference && target
      ? simulateSegment({ reference, target, mode })
      : null;
  const options = usable.map((row) => ({
    label: `${letterOf(row.id)} · ${formatDate(row.startDate)}`,
    value: row.id,
  }));
  const modes: { key: SegmentSimulationMode; label: string }[] = [
    {
      key: 'sameDistance',
      label: t('vehicle.fuel.comparison.sameDistance'),
    },
    {
      key: 'sameConsumption',
      label: t('vehicle.fuel.comparison.sameConsumption'),
    },
    { key: 'sameSpend', label: t('vehicle.fuel.comparison.sameSpend') },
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
  const scenarioHint =
    mode === 'sameDistance'
      ? t('vehicle.fuel.comparison.scenarioDistanceHint')
      : mode === 'sameConsumption'
        ? t('vehicle.fuel.comparison.scenarioConsumptionHint')
        : t('vehicle.fuel.comparison.scenarioSpendHint');
  const baseCostSource: SimulationSource =
    mode === 'sameDistance' ? 'reference' : 'target';
  const baseCostLetter = sourceLetter(baseCostSource) ?? '';
  const baseDistanceLetter = sourceLetter('target') ?? '';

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
                  {modes.map((item) => (
                    <Button
                      key={item.key}
                      label={item.label}
                      size='sm'
                      variant={mode === item.key ? 'primary' : 'outline'}
                      onPress={() => setMode(item.key)}
                    />
                  ))}
                </Row>
                {simulation ? (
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
