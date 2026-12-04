import {
  isShoppingUnit,
  normalizeShoppingUnit,
} from '../units';

describe('normalizeShoppingUnit', () => {
  it('maps legacy aliases to canonical unit codes', () => {
    expect(normalizeShoppingUnit('u')).toBe('unit');
    expect(normalizeShoppingUnit('KGS')).toBe('kg');
    expect(normalizeShoppingUnit('litros')).toBe('l');
    expect(normalizeShoppingUnit(' lb ')).toBe('lb');
  });

  it('keeps unknown units legible and normalizes empty values', () => {
    expect(normalizeShoppingUnit('oz')).toBe('oz');
    expect(normalizeShoppingUnit('  ')).toBeNull();
    expect(normalizeShoppingUnit(null)).toBeNull();
  });

  it('recognizes only canonical unit codes', () => {
    expect(isShoppingUnit('kg')).toBe(true);
    expect(isShoppingUnit('oz')).toBe(false);
    expect(isShoppingUnit('u')).toBe(false);
  });
});
