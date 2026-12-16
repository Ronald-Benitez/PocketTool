import {
  buildFuelMetrics,
  calculateThirdValue,
  consumptionDistanceUnit,
  convertDistance,
  convertVolume,
  fromKmPerL,
  selectConsumption,
  toKmPerL,
} from '../units';

describe('vehicle units', () => {
  it('converts distance and volume', () => {
    expect(convertDistance(1, 'mi', 'km')).toBeCloseTo(1.609344, 6);
    expect(convertVolume(1, 'gal', 'L')).toBeCloseTo(3.785411784, 6);
  });

  it('calculates the third value', () => {
    expect(calculateThirdValue({ mode: 'total', volume: 10, pricePerUnit: 350 })).toBe(3500);
    expect(calculateThirdValue({ mode: 'price', volume: 8, total: 3200 })).toBe(400);
    expect(calculateThirdValue({ mode: 'volume', pricePerUnit: 400, total: 3200 })).toBe(8);
  });

  it('returns all consumption formats', () => {
    const metrics = buildFuelMetrics({ distanceKm: 100, volumeL: 10, totalCost: 2000 });
    expect(metrics).not.toBeNull();
    expect(metrics?.kmPerL).toBeCloseTo(10, 6);
    expect(metrics?.lPer100km).toBeCloseTo(10, 6);
    expect(selectConsumption(metrics, 'km_l')).toBeCloseTo(10, 6);
    expect(selectConsumption(metrics, 'l_100km')).toBeCloseTo(10, 6);
    expect(selectConsumption(metrics, 'gal_60mi')).not.toBeNull();
  });

  it('round-trips consumption through every display format', () => {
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
    for (const format of formats) {
      const shown = fromKmPerL(12, format);
      expect(shown).toBeGreaterThan(0);
      expect(toKmPerL(shown, format)).toBeCloseTo(12, 6);
    }
    expect(toKmPerL(0, 'km_l')).toBeNull();
    expect(toKmPerL(-3, 'km_l')).toBeNull();
  });

  it('derives the distance unit from the consumption format', () => {
    expect(consumptionDistanceUnit('mi_gal')).toBe('mi');
    expect(consumptionDistanceUnit('mi_l')).toBe('mi');
    expect(consumptionDistanceUnit('l_60mi')).toBe('mi');
    expect(consumptionDistanceUnit('gal_60mi')).toBe('mi');
    expect(consumptionDistanceUnit('km_gal')).toBe('km');
    expect(consumptionDistanceUnit('km_l')).toBe('km');
    expect(consumptionDistanceUnit('l_100km')).toBe('km');
    expect(consumptionDistanceUnit('gal_100km')).toBe('km');
  });
});
