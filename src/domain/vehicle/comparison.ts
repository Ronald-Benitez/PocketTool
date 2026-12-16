import { segmentCostCents, segmentDistanceKm } from './fuel';
import type { ConsumptionFormat, FuelSegment } from './types';
import { lowerIsBetter, selectConsumption } from './units';

export type SegmentComparisonRow = {
  id: number;
  status: FuelSegment['status'];
  startDate: number;
  endDate: number;
  fills: number;
  distanceKm: number;
  volumeL: number;
  consumption: number | null;
  pricePerL: number | null;
  totalCostCents: number;
  costPerKm: number | null;
  kmPerL: number | null;
};

export const buildSegmentComparisonRow = (
  segment: FuelSegment,
  format: ConsumptionFormat
): SegmentComparisonRow => {
  const distanceKm = segmentDistanceKm(segment);
  const volumeL =
    segment.metrics?.volumeL ??
    segment.entries.reduce((total, item) => total + item.volumeL, 0);
  const totalCostCents = segmentCostCents(segment);
  // Normalized metrics only exist for closed segments, matching the segment
  // summary: an open segment shows its totals but no average price or cost.
  const pricePerL = segment.metrics?.pricePerL ?? null;
  const costPerKm = segment.metrics?.costPerKm ?? null;
  const kmPerL = segment.metrics?.kmPerL ?? null;

  return {
    id: segment.id,
    status: segment.status,
    startDate: segment.startEntry.date,
    endDate: segment.endEntry.date,
    fills: segment.entries.length,
    distanceKm,
    volumeL,
    consumption: selectConsumption(segment.metrics, format),
    pricePerL,
    totalCostCents,
    costPerKm,
    kmPerL,
  };
};

export const buildSegmentComparison = (
  segments: FuelSegment[],
  format: ConsumptionFormat
): SegmentComparisonRow[] =>
  segments.map((segment) => buildSegmentComparisonRow(segment, format));

export type SegmentRanks = {
  bestConsumption: number | null;
  worstConsumption: number | null;
  lowestCostPerDistance: number | null;
  lowestPrice: number | null;
};

export const rankSegmentRows = (
  rows: SegmentComparisonRow[],
  format: ConsumptionFormat
): SegmentRanks => {
  const withConsumption = rows.filter(
    (row): row is SegmentComparisonRow & { consumption: number } =>
      row.consumption != null && Number.isFinite(row.consumption)
  );
  const lower = lowerIsBetter(format);
  const sorted = [...withConsumption].sort((a, b) =>
    lower ? a.consumption - b.consumption : b.consumption - a.consumption
  );
  const cheapestDistance = rows
    .filter(
      (row): row is SegmentComparisonRow & { costPerKm: number } =>
        row.costPerKm != null
    )
    .sort((a, b) => a.costPerKm - b.costPerKm);
  const cheapestPrice = rows
    .filter(
      (row): row is SegmentComparisonRow & { pricePerL: number } =>
        row.pricePerL != null
    )
    .sort((a, b) => a.pricePerL - b.pricePerL);

  return {
    bestConsumption: sorted[0]?.id ?? null,
    worstConsumption: sorted.length ? sorted[sorted.length - 1].id : null,
    lowestCostPerDistance: cheapestDistance[0]?.id ?? null,
    lowestPrice: cheapestPrice[0]?.id ?? null,
  };
};

export type SegmentSimulationMode =
  | 'sameDistance'
  | 'sameConsumption'
  | 'sameSpend';

export type SimulationSource = 'reference' | 'target' | 'estimated';

/**
 * Every value that takes part in a simulation, including where it came from.
 * The comparison base is always expressed in the same dimension as the result:
 * cost against cost at the same distance, or distance against distance at the
 * same spend. That keeps the difference meaningful when distances differ.
 */
export type SegmentSimulation = {
  mode: SegmentSimulationMode;
  distanceKm: number | null;
  distanceSource: SimulationSource | null;
  consumptionKmPerL: number | null;
  consumptionSource: Exclude<SimulationSource, 'estimated'> | null;
  pricePerL: number | null;
  priceSource: Exclude<SimulationSource, 'estimated'> | null;
  costCents: number | null;
  costSource: SimulationSource | null;
  volumeL: number | null;
  baseCostCents: number | null;
  baseCostDistanceKm: number | null;
  baseDistanceKm: number | null;
  differenceCents: number | null;
  differenceDistanceKm: number | null;
  /** Reference spend minus the target equivalent at the reference distance. */
  equivalentDifferenceCents: number | null;
  actualCostCents: number;
  actualDistanceKm: number;
};

export const simulateSegment = ({
  reference,
  target,
  mode,
}: {
  reference: SegmentComparisonRow;
  target: SegmentComparisonRow;
  mode: SegmentSimulationMode;
}): SegmentSimulation | null => {
  const base: SegmentSimulation = {
    mode,
    distanceKm: null,
    distanceSource: null,
    consumptionKmPerL: null,
    consumptionSource: null,
    pricePerL: null,
    priceSource: null,
    costCents: null,
    costSource: null,
    volumeL: null,
    baseCostCents: null,
    baseCostDistanceKm: null,
    baseDistanceKm: null,
    differenceCents: null,
    differenceDistanceKm: null,
    equivalentDifferenceCents: null,
    actualCostCents: target.totalCostCents,
    actualDistanceKm: target.distanceKm,
  };

  if (mode === 'sameDistance') {
    if (
      reference.distanceKm <= 0 ||
      reference.totalCostCents <= 0 ||
      target.kmPerL == null ||
      target.pricePerL == null
    ) {
      return null;
    }
    const distanceKm = reference.distanceKm;
    const volumeL = distanceKm / target.kmPerL;
    // Keep full precision; the UI rounds cents only for display.
    const costCents = volumeL * target.pricePerL * 100;
    return {
      ...base,
      distanceKm,
      distanceSource: 'reference',
      consumptionKmPerL: target.kmPerL,
      consumptionSource: 'target',
      pricePerL: target.pricePerL,
      priceSource: 'target',
      volumeL,
      costCents,
      costSource: 'estimated',
      baseCostCents: reference.totalCostCents,
      baseCostDistanceKm: distanceKm,
      differenceCents: costCents - reference.totalCostCents,
      equivalentDifferenceCents: reference.totalCostCents - costCents,
    };
  }

  if (mode === 'sameConsumption') {
    if (
      reference.kmPerL == null ||
      target.distanceKm <= 0 ||
      target.totalCostCents <= 0 ||
      target.pricePerL == null
    ) {
      return null;
    }
    const distanceKm = target.distanceKm;
    const volumeL = distanceKm / reference.kmPerL;
    // Keep full precision; the UI rounds cents only for display.
    const costCents = volumeL * target.pricePerL * 100;
    return {
      ...base,
      distanceKm,
      distanceSource: 'target',
      consumptionKmPerL: reference.kmPerL,
      consumptionSource: 'reference',
      pricePerL: target.pricePerL,
      priceSource: 'target',
      volumeL,
      costCents,
      costSource: 'estimated',
      baseCostCents: target.totalCostCents,
      baseCostDistanceKm: distanceKm,
      differenceCents: costCents - target.totalCostCents,
    };
  }

  if (
    reference.kmPerL == null ||
    reference.pricePerL == null ||
    target.distanceKm <= 0 ||
    target.totalCostCents <= 0
  ) {
    return null;
  }
  const costCents = target.totalCostCents;
  const volumeL = costCents / 100 / reference.pricePerL;
  const distanceKm = volumeL * reference.kmPerL;
  return {
    ...base,
    distanceKm,
    distanceSource: 'estimated',
    consumptionKmPerL: reference.kmPerL,
    consumptionSource: 'reference',
    pricePerL: reference.pricePerL,
    priceSource: 'reference',
    volumeL,
    costCents,
    costSource: 'target',
    baseDistanceKm: target.distanceKm,
    differenceDistanceKm: distanceKm - target.distanceKm,
  };
};

/** Where a builder value comes from: segment A, segment B or a manual value. */
export type ScenarioOrigin = 'reference' | 'target' | 'manual';

export type ScenarioMetricInput = {
  origin: ScenarioOrigin;
  /**
   * Manual value, only used when origin is 'manual'. Distance in km,
   * consumption in km/L and price per liter.
   */
  value?: number | null;
};

/** Sources for the free scenario builder, one per metric. */
export type SegmentScenarioInputs = {
  distance: ScenarioMetricInput;
  consumption: ScenarioMetricInput;
  price: ScenarioMetricInput;
};

export type SegmentComparisonPreset =
  | SegmentSimulationMode
  | 'sameDistancePriceB'
  | 'distanceAConsumptionB';

export type ScenarioBase = {
  origin: Exclude<ScenarioOrigin, 'manual'>;
  distanceKm: number;
  costCents: number | null;
  /** Scenario cost minus this base cost; negative is a saving. */
  differenceCents: number | null;
};

export type SegmentScenario = {
  distanceKm: number;
  distanceOrigin: ScenarioOrigin;
  consumptionKmPerL: number;
  consumptionOrigin: ScenarioOrigin;
  pricePerL: number;
  priceOrigin: ScenarioOrigin;
  volumeL: number;
  costCents: number;
  /** Base of the segment that provides the distance. Null for a manual distance. */
  base: ScenarioBase | null;
  /** Both segments normalized at a manual distance. Null otherwise. */
  normalizedBases: ScenarioBase[] | null;
};

const resolveScenarioMetric = (
  input: ScenarioMetricInput,
  referenceValue: number | null,
  targetValue: number | null
) => {
  if (input.origin === 'manual') {
    return input.value != null && Number.isFinite(input.value)
      ? input.value
      : null;
  }
  return input.origin === 'reference' ? referenceValue : targetValue;
};

const normalizeScenarioBase = (
  segment: SegmentComparisonRow,
  origin: ScenarioBase['origin'],
  distanceKm: number,
  scenarioCostCents: number
): ScenarioBase => {
  const costCents =
    segment.kmPerL != null &&
    segment.kmPerL > 0 &&
    segment.pricePerL != null &&
    segment.pricePerL > 0
      ? (distanceKm / segment.kmPerL) * segment.pricePerL * 100
      : null;
  return {
    origin,
    distanceKm,
    costCents,
    differenceCents:
      costCents != null ? scenarioCostCents - costCents : null,
  };
};

/**
 * Free scenario: distance, consumption and price can each come from A, B or a
 * manual value. Volume = distance / consumption and cost = volume * price.
 * The comparison base comes from the segment that provides the distance; with
 * a manual distance both segments are normalized at that distance instead.
 */
export const simulateSegmentScenario = ({
  reference,
  target,
  inputs,
}: {
  reference: SegmentComparisonRow;
  target: SegmentComparisonRow;
  inputs: SegmentScenarioInputs;
}): SegmentScenario | null => {
  const distanceKm = resolveScenarioMetric(
    inputs.distance,
    reference.distanceKm,
    target.distanceKm
  );
  const consumptionKmPerL = resolveScenarioMetric(
    inputs.consumption,
    reference.kmPerL,
    target.kmPerL
  );
  const pricePerL = resolveScenarioMetric(
    inputs.price,
    reference.pricePerL,
    target.pricePerL
  );
  if (
    distanceKm == null ||
    !(distanceKm > 0) ||
    consumptionKmPerL == null ||
    !(consumptionKmPerL > 0) ||
    pricePerL == null ||
    !(pricePerL > 0)
  ) {
    return null;
  }

  const volumeL = distanceKm / consumptionKmPerL;
  // Keep full precision; the UI rounds cents only for display.
  const costCents = volumeL * pricePerL * 100;

  if (inputs.distance.origin === 'manual') {
    return {
      distanceKm,
      distanceOrigin: 'manual',
      consumptionKmPerL,
      consumptionOrigin: inputs.consumption.origin,
      pricePerL,
      priceOrigin: inputs.price.origin,
      volumeL,
      costCents,
      base: null,
      normalizedBases: [
        normalizeScenarioBase(reference, 'reference', distanceKm, costCents),
        normalizeScenarioBase(target, 'target', distanceKm, costCents),
      ],
    };
  }

  const origin = inputs.distance.origin;
  const base = normalizeScenarioBase(
    origin === 'reference' ? reference : target,
    origin,
    distanceKm,
    costCents
  );
  // Without the distance segment metrics there is no comparison base.
  if (base.costCents == null) return null;

  return {
    distanceKm,
    distanceOrigin: origin,
    consumptionKmPerL,
    consumptionOrigin: inputs.consumption.origin,
    pricePerL,
    priceOrigin: inputs.price.origin,
    volumeL,
    costCents,
    base,
    normalizedBases: null,
  };
};

/**
 * Sources each preset fills in the builder. `sameSpend` is the inverse
 * calculation (it estimates distance) and stays outside the builder.
 */
export const scenarioPresetInputs = (
  preset: SegmentComparisonPreset
): SegmentScenarioInputs | null => {
  switch (preset) {
    case 'sameDistance':
      return {
        distance: { origin: 'reference' },
        consumption: { origin: 'target' },
        price: { origin: 'target' },
      };
    case 'sameConsumption':
      return {
        distance: { origin: 'target' },
        consumption: { origin: 'reference' },
        price: { origin: 'target' },
      };
    case 'sameDistancePriceB':
      return {
        distance: { origin: 'reference' },
        consumption: { origin: 'reference' },
        price: { origin: 'target' },
      };
    case 'distanceAConsumptionB':
      return {
        distance: { origin: 'reference' },
        consumption: { origin: 'target' },
        price: { origin: 'reference' },
      };
    case 'sameSpend':
    default:
      return null;
  }
};
