import { groupFuelSegments } from '../fuel';
import {
  buildSegmentComparison,
  rankSegmentRows,
  simulateSegment,
} from '../comparison';

const base = {
  vehicle_id: 1,
  distance_unit: 'km',
  volume_unit: 'L',
  is_full_tank: 1,
};

const entries = [
  { ...base, id: 1, date: 1, odometer: 1000, volume: 10, total_cost: 2000 },
  { ...base, id: 2, date: 2, odometer: 1200, volume: 10, total_cost: 2000 },
  { ...base, id: 3, date: 3, odometer: 1500, volume: 20, total_cost: 6000 },
];

describe('vehicle segment comparison', () => {
  it('builds comparable rows for each segment', () => {
    const rows = buildSegmentComparison(groupFuelSegments(entries), 'km_l');

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      distanceKm: 200,
      volumeL: 10,
      totalCostCents: 2000,
      consumption: 20,
      pricePerL: 2,
      costPerKm: 0.1,
      kmPerL: 20,
    });
    expect(rows[1]).toMatchObject({
      distanceKm: 300,
      volumeL: 20,
      totalCostCents: 6000,
      consumption: 15,
      pricePerL: 3,
      costPerKm: 0.2,
      kmPerL: 15,
    });
  });

  it('ranks best and cheapest according to the format', () => {
    const segments = groupFuelSegments(entries);
    const higher = rankSegmentRows(
      buildSegmentComparison(segments, 'km_l'),
      'km_l'
    );
    expect(higher).toEqual({
      bestConsumption: 0,
      worstConsumption: 1,
      lowestCostPerDistance: 0,
      lowestPrice: 0,
    });

    const lower = rankSegmentRows(
      buildSegmentComparison(segments, 'l_100km'),
      'l_100km'
    );
    expect(lower.bestConsumption).toBe(0);
    expect(lower.worstConsumption).toBe(1);
  });

  it('compares at the same distance against a valid base', () => {
    const [reference, target] = buildSegmentComparison(
      groupFuelSegments(entries),
      'km_l'
    );

    const sameDistance = simulateSegment({
      reference,
      target,
      mode: 'sameDistance',
    });

    // 200 km at the target consumption and price, against the reference cost
    // measured at that very same distance (not the target original cost).
    expect(sameDistance).toMatchObject({
      distanceKm: 200,
      distanceSource: 'reference',
      consumptionKmPerL: 15,
      consumptionSource: 'target',
      pricePerL: 3,
      priceSource: 'target',
      baseCostCents: 2000,
      baseCostDistanceKm: 200,
    });
    expect(sameDistance?.volumeL).toBeCloseTo(13.3333, 3);
    expect(sameDistance?.costCents).toBeCloseTo(4000, 6);
    expect(sameDistance?.differenceCents).toBeCloseTo(2000, 6);
    expect(sameDistance?.equivalentDifferenceCents).toBeCloseTo(-2000, 6);
  });

  it('simulates the reference consumption at the target distance', () => {
    const [reference, target] = buildSegmentComparison(
      groupFuelSegments(entries),
      'km_l'
    );

    const sameConsumption = simulateSegment({
      reference,
      target,
      mode: 'sameConsumption',
    });

    expect(sameConsumption).toMatchObject({
      distanceKm: 300,
      distanceSource: 'target',
      consumptionKmPerL: 20,
      consumptionSource: 'reference',
      pricePerL: 3,
      priceSource: 'target',
      volumeL: 15,
      baseCostCents: 6000,
    });
    expect(sameConsumption?.costCents).toBeCloseTo(4500, 6);
    expect(sameConsumption?.differenceCents).toBeCloseTo(-1500, 6);
  });

  it('simulates how far the target could go with the same spend', () => {
    const [reference, target] = buildSegmentComparison(
      groupFuelSegments(entries),
      'km_l'
    );

    const sameSpend = simulateSegment({
      reference,
      target,
      mode: 'sameSpend',
    });

    expect(sameSpend).toMatchObject({
      costCents: 6000,
      costSource: 'target',
      consumptionKmPerL: 20,
      consumptionSource: 'reference',
      pricePerL: 2,
      priceSource: 'reference',
      baseDistanceKm: 300,
      differenceDistanceKm: 300,
    });
    expect(sameSpend?.distanceKm).toBeCloseTo(600, 6);
    expect(sameSpend?.volumeL).toBeCloseTo(30, 6);
  });

  it('keeps the same result in km/L and mi/gal', () => {
    const kmToMi = (km: number) => km / 1.609344;
    const lToGal = (l: number) => l / 3.785411784;
    const kmEntries = [
      {
        ...base,
        id: 1,
        date: 1,
        odometer: 1000,
        volume: 10,
        total_cost: 2000,
        distance_unit: 'km',
        volume_unit: 'L',
        is_full_tank: 1,
      },
      {
        ...base,
        id: 2,
        date: 2,
        odometer: 1146.5,
        volume: 17.943,
        total_cost: 2275,
        distance_unit: 'km',
        volume_unit: 'L',
        is_full_tank: 1,
      },
      {
        ...base,
        id: 3,
        date: 3,
        odometer: 1264,
        volume: 13.06,
        total_cost: 1656,
        distance_unit: 'km',
        volume_unit: 'L',
        is_full_tank: 1,
      },
    ];
    const miEntries = kmEntries.map((entry) => ({
      ...entry,
      odometer: kmToMi(entry.odometer),
      volume: lToGal(entry.volume),
      distance_unit: 'mi',
      volume_unit: 'gal',
    }));

    const kmRows = buildSegmentComparison(groupFuelSegments(kmEntries), 'km_l');
    const miRows = buildSegmentComparison(groupFuelSegments(miEntries), 'mi_gal');

    const kmForward = simulateSegment({
      reference: kmRows[0],
      target: kmRows[1],
      mode: 'sameDistance',
    });
    const miForward = simulateSegment({
      reference: miRows[0],
      target: miRows[1],
      mode: 'sameDistance',
    });
    const kmReverse = simulateSegment({
      reference: kmRows[1],
      target: kmRows[0],
      mode: 'sameDistance',
    });
    const miReverse = simulateSegment({
      reference: miRows[1],
      target: miRows[0],
      mode: 'sameDistance',
    });

    // A at B's cost per distance: 146.5 km × 0.14094 ≈ $20.65 vs $22.75.
    expect(kmForward?.costCents).toBeCloseTo(2065, -1);
    expect(kmForward?.differenceCents).toBeCloseTo(-210, -1);
    // B at A's cost per distance: 117.5 km × 0.15529 ≈ $18.25 vs $16.56.
    expect(kmReverse?.costCents).toBeCloseTo(1825, -1);
    expect(kmReverse?.differenceCents).toBeCloseTo(169, -1);

    // The domain keeps fractional cents; only the UI rounds for display.
    expect(Number.isInteger(kmForward?.costCents)).toBe(false);
    expect(Number.isInteger(kmForward?.differenceCents)).toBe(false);
    expect(kmForward?.equivalentDifferenceCents).toBeCloseTo(210.3, 0);
    expect(kmReverse?.equivalentDifferenceCents).toBeCloseTo(-168.7, 0);

    expect(
      Math.abs((kmForward?.costCents ?? 0) - (miForward?.costCents ?? 0))
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs(
        (kmForward?.differenceCents ?? 0) -
          (miForward?.differenceCents ?? 0)
      )
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs((kmReverse?.costCents ?? 0) - (miReverse?.costCents ?? 0))
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs(
        (kmReverse?.differenceCents ?? 0) -
          (miReverse?.differenceCents ?? 0)
      )
    ).toBeLessThanOrEqual(1);
  });

  it('does not simulate without consumption data', () => {
    const segments = groupFuelSegments([
      ...entries,
      { ...base, id: 4, date: 4, odometer: 1600, volume: 5, is_full_tank: 0 },
    ]);
    const rows = buildSegmentComparison(segments, 'km_l');

    expect(
      simulateSegment({
        reference: rows[0],
        target: { ...rows[1], kmPerL: null },
        mode: 'sameDistance',
      })
    ).toBeNull();
  });
});
