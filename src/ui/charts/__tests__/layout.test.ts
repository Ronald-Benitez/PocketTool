import {
  estimateTextWidth,
  fitAxisLabel,
  resolveLeftPadding,
} from '../layout';

describe('chart axis layout', () => {
  it('keeps the minimum padding for short labels', () => {
    expect(resolveLeftPadding(['0', '10', '20'], 411)).toBe(48);
  });

  it('grows for long unit labels', () => {
    const padding = resolveLeftPadding(['12.5 mi/gal', '25 mi/gal'], 411);
    expect(padding).toBeGreaterThan(48);
    expect(padding).toBeLessThanOrEqual(140);
  });

  it('caps at 40% of a narrow chart', () => {
    expect(resolveLeftPadding(['1,234,567.89 L/100 km'], 220)).toBe(88);
  });

  it('ellipsizes labels that do not fit', () => {
    const label = fitAxisLabel('1,234,567.89 L/100 km', 60);
    expect(label.endsWith('…')).toBe(true);
    expect(Array.from(label).length).toBeLessThan(
      Array.from('1,234,567.89 L/100 km').length
    );
  });

  it('estimates width proportional to text length', () => {
    expect(estimateTextWidth('1234')).toBeGreaterThan(estimateTextWidth('12'));
  });
});
