import {
  CATEGORY_ICON_GROUPS,
  CATEGORY_ICON_PRESETS,
  firstGrapheme,
  isCategoryIconPreset,
  resolveCategoryIcon,
} from '../icons';

const category = (overrides: Partial<Parameters<typeof resolveCategoryIcon>[0]> = {}) => ({
  category_name: 'Comida',
  kind: 'none' as const,
  ...overrides,
});

describe('category icon resolution', () => {
  it('resolves a known preset with its color', () => {
    expect(
      resolveCategoryIcon(category({ kind: 'preset', value: 'restaurant', color: '#FF0000' }))
    ).toEqual({ kind: 'preset', name: 'restaurant', color: '#FF0000' });
  });

  it('resolves a preset without color as null', () => {
    expect(resolveCategoryIcon(category({ kind: 'preset', value: 'home' }))).toEqual({
      kind: 'preset',
      name: 'home',
      color: null,
    });
  });

  it('resolves an emoji with its color', () => {
    expect(resolveCategoryIcon(category({ kind: 'emoji', value: '🍕', color: '#00FF00' }))).toEqual(
      { kind: 'emoji', emoji: '🍕', color: '#00FF00' }
    );
  });

  it('resolves an image when the file exists', () => {
    expect(
      resolveCategoryIcon(category({ kind: 'image', value: 'cat-123-abc.png' }), () => true)
    ).toEqual({ kind: 'image', file: 'cat-123-abc.png' });
  });

  it('assumes the image exists when no checker is provided', () => {
    expect(resolveCategoryIcon(category({ kind: 'image', value: 'cat-1.png' }))).toEqual({
      kind: 'image',
      file: 'cat-1.png',
    });
  });

  it('falls back when the image is missing', () => {
    expect(
      resolveCategoryIcon(category({ kind: 'image', value: 'cat-1.png' }), () => false)
    ).toEqual({ kind: 'fallback', label: 'C' });
  });

  it('falls back when the image checker throws', () => {
    expect(
      resolveCategoryIcon(category({ kind: 'image', value: 'cat-1.png' }), () => {
        throw new Error('disk error');
      })
    ).toEqual({ kind: 'fallback', label: 'C' });
  });

  it('falls back for an unknown preset', () => {
    expect(resolveCategoryIcon(category({ kind: 'preset', value: 'not-real' }))).toEqual({
      kind: 'fallback',
      label: 'C',
    });
  });

  it('falls back for an empty emoji', () => {
    expect(resolveCategoryIcon(category({ kind: 'emoji', value: '   ' }))).toEqual({
      kind: 'fallback',
      label: 'C',
    });
    expect(resolveCategoryIcon(category({ kind: 'emoji', value: null }))).toEqual({
      kind: 'fallback',
      label: 'C',
    });
  });

  it('falls back for a none kind', () => {
    expect(resolveCategoryIcon(category({ kind: 'none', value: 'home' }))).toEqual({
      kind: 'fallback',
      label: 'C',
    });
  });

  it('never throws with a malformed category', () => {
    expect(() =>
      resolveCategoryIcon({ category_name: '', kind: 'image', value: '' })
    ).not.toThrow();
    expect(resolveCategoryIcon({ category_name: '', kind: 'image', value: '' })).toEqual({
      kind: 'fallback',
      label: '?',
    });
  });
});

describe('first grapheme fallback', () => {
  it('returns the first letter of the trimmed name', () => {
    expect(firstGrapheme('  renta ')).toBe('R');
  });

  it('keeps an emoji as one grapheme', () => {
    expect(firstGrapheme('🏠 Casa')).toBe('🏠');
    expect(firstGrapheme('👨‍👩‍👧 Familia')).toBe('👨‍👩‍👧');
  });

  it('returns ? for an empty name', () => {
    expect(firstGrapheme('')).toBe('?');
    expect(firstGrapheme('   ')).toBe('?');
  });
});

describe('preset catalog', () => {
  it('has no duplicated icons', () => {
    expect(new Set(CATEGORY_ICON_PRESETS).size).toBe(CATEGORY_ICON_PRESETS.length);
  });

  it('has 56 unique plain strings across the groups', () => {
    expect(CATEGORY_ICON_PRESETS).toHaveLength(56);
    expect(CATEGORY_ICON_PRESETS.every((name) => typeof name === 'string' && name.length > 0)).toBe(
      true
    );
  });

  it('keeps unique group keys and every group non-empty', () => {
    const keys = CATEGORY_ICON_GROUPS.map((group) => group.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(CATEGORY_ICON_GROUPS.every((group) => group.icons.length > 0)).toBe(true);
  });

  it('recognizes catalog members only', () => {
    expect(isCategoryIconPreset(CATEGORY_ICON_PRESETS[0])).toBe(true);
    expect(isCategoryIconPreset('definitely-not-an-icon')).toBe(false);
  });
});
