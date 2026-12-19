import { CATEGORY_ICON_PRESETS } from '../../domain/categories/icons';
import { categoryInputSchema, categoryUpdateSchema } from '../entities';

const base = { category_name: '  Comida  ' };

const parse = (value: Record<string, unknown>) => categoryInputSchema.safeParse(value);

describe('categoryInputSchema', () => {
  it('trims the name and defaults to no icon', () => {
    const parsed = categoryInputSchema.parse(base);
    expect(parsed.category_name).toBe('Comida');
    expect(parsed.icon_kind).toBe('none');
    expect(parsed.icon_value).toBeNull();
  });

  it('normalizes icon_value to null when there is no icon', () => {
    const parsed = categoryInputSchema.parse({
      category_name: 'Comida',
      icon_kind: 'none',
      icon_value: 'restaurant',
      icon_color: '#AABBCC',
    });
    expect(parsed.icon_value).toBeNull();
    expect(parsed.icon_color).toBe('#AABBCC');
  });

  it('accepts every icon kind', () => {
    const values: Record<string, string> = {
      none: 'ignored',
      preset: CATEGORY_ICON_PRESETS[0],
      emoji: '😀',
      image: 'cat-1700000000-abc.png',
    };
    for (const kind of ['none', 'preset', 'emoji', 'image'] as const) {
      expect(
        parse({ category_name: 'Comida', icon_kind: kind, icon_value: values[kind] }).success
      ).toBe(true);
    }
  });

  it('accepts jpg, jpeg, png and webp image names', () => {
    for (const file of ['a.jpg', 'cat-1.jpeg', 'cat-1.png', 'cat-2.webp']) {
      expect(parse({ category_name: 'Comida', icon_kind: 'image', icon_value: file }).success).toBe(
        true
      );
    }
  });

  it('rejects a preset outside the catalog', () => {
    expect(
      parse({ category_name: 'Comida', icon_kind: 'preset', icon_value: 'not-a-real-icon' })
        .success
    ).toBe(false);
    expect(parse({ category_name: 'Comida', icon_kind: 'preset' }).success).toBe(false);
  });

  it('rejects an empty emoji or one with more than 4 code points', () => {
    expect(parse({ category_name: 'Comida', icon_kind: 'emoji', icon_value: '' }).success).toBe(
      false
    );
    expect(
      parse({ category_name: 'Comida', icon_kind: 'emoji', icon_value: '   ' }).success
    ).toBe(false);
    expect(
      parse({ category_name: 'Comida', icon_kind: 'emoji', icon_value: '👨‍👩‍👧‍👦' }).success
    ).toBe(false);
    expect(
      parse({ category_name: 'Comida', icon_kind: 'emoji', icon_value: '👨‍👩' }).success
    ).toBe(true);
    expect(
      parse({ category_name: 'Comida', icon_kind: 'emoji', icon_value: '❤️' }).success
    ).toBe(true);
  });

  it('rejects image names with paths, urls, dots or a bad extension', () => {
    for (const icon_value of [
      '../cat.png',
      'folder/cat.png',
      'http://example.com/cat.png',
      'cat..png',
      'cat.png.exe',
      'CAT.png',
      '-cat.png',
      'cat.gif',
    ]) {
      expect(parse({ category_name: 'Comida', icon_kind: 'image', icon_value }).success).toBe(
        false
      );
    }
  });

  it('rejects an invalid color', () => {
    for (const icon_color of ['red', '#FFF', '#GGGGGG', '#1234567', '123456']) {
      expect(
        parse({
          category_name: 'Comida',
          icon_kind: 'preset',
          icon_value: CATEGORY_ICON_PRESETS[0],
          icon_color,
        }).success
      ).toBe(false);
    }
  });

  it('accepts 6 and 8 digit hex colors', () => {
    for (const icon_color of ['#A1B2C3', '#a1b2c3d4']) {
      expect(
        parse({
          category_name: 'Comida',
          icon_kind: 'emoji',
          icon_value: '😀',
          icon_color,
        }).success
      ).toBe(true);
    }
  });

  it('rejects empty or too long names', () => {
    expect(parse({ category_name: '   ' }).success).toBe(false);
    expect(parse({ category_name: 'a'.repeat(121) }).success).toBe(false);
    expect(parse({ category_name: 'a'.repeat(120) }).success).toBe(true);
  });

  it('rejects unknown keys', () => {
    expect(parse({ category_name: 'Comida', nope: true }).success).toBe(false);
  });
});

describe('categoryUpdateSchema', () => {
  it('accepts partial patches', () => {
    expect(categoryUpdateSchema.safeParse({}).success).toBe(true);
    expect(categoryUpdateSchema.safeParse({ category_name: 'Otra' }).success).toBe(true);
    expect(categoryUpdateSchema.safeParse({ icon_color: '#112233' }).success).toBe(true);
    expect(
      categoryUpdateSchema.safeParse({ icon_kind: 'emoji', icon_value: '😀' }).success
    ).toBe(true);
    expect(
      categoryUpdateSchema.safeParse({ id: 3, icon_kind: 'image', icon_value: 'cat-1.png' })
        .success
    ).toBe(true);
  });

  it('normalizes icon_value when the patch clears the icon', () => {
    const parsed = categoryUpdateSchema.parse({ icon_kind: 'none' });
    expect(parsed.icon_value).toBeNull();
  });

  it('rejects an invalid partial patch', () => {
    expect(
      categoryUpdateSchema.safeParse({ icon_kind: 'preset', icon_value: 'nope' }).success
    ).toBe(false);
    expect(
      categoryUpdateSchema.safeParse({ icon_kind: 'emoji', icon_value: '' }).success
    ).toBe(false);
    expect(
      categoryUpdateSchema.safeParse({ icon_kind: 'image', icon_value: 'a/b.png' }).success
    ).toBe(false);
    expect(categoryUpdateSchema.safeParse({ icon_color: 'blue' }).success).toBe(false);
  });
});
