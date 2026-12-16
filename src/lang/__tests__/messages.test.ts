import { dayShortKey, monthKey, themeContrastKey } from '../keys';
import { en, es } from '../messages';
import { interpolate, resolvePath, translate } from '../translate';

const flatten = (value: unknown, prefix = ''): string[] => {
  if (!value || typeof value !== 'object') return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    flatten(child, prefix ? `${prefix}.${key}` : key)
  );
};

describe('translations', () => {
  it('keeps the same keys in English and Spanish', () => {
    expect(flatten(es).sort()).toEqual(flatten(en).sort());
  });

  it('resolves nested keys', () => {
    expect(resolvePath(en, 'records.header')).toBe('Manage Records');
    expect(translate('en', 'records.header')).toBe('Manage Records');
    expect(translate('es', 'records.header')).toBe('Gestionar Registros');
  });

  it('interpolates parameters', () => {
    expect(interpolate('Reset {palette}', { palette: 'dark' })).toBe(
      'Reset dark'
    );
    expect(
      translate('es', 'theme.confirmResetPalette', { palette: 'oscura' })
    ).toContain('oscura');
  });

  it('builds dynamic keys with helpers', () => {
    expect(monthKey(0)).toBe('months.0');
    expect(dayShortKey(0)).toBe('daysShort.0');
    expect(themeContrastKey('onPrimary')).toBe('theme.contrast.onPrimary');
  });

  it('returns localized months as an array', () => {
    expect(Object.values(en.months)).toHaveLength(12);
    expect(Object.values(es.months)).toHaveLength(12);
  });

  it('localizes selector defaults and record titles', () => {
    expect(translate('es', 'selectPlaceholder')).toBe('Selecciona una opción');
    expect(translate('es', 'noOptions')).toBe('No hay opciones disponibles');
    expect(translate('es', 'item.add')).toBe('Crear registro');
    expect(translate('en', 'item.edit')).toBe('Edit record');
  });

  it('keeps shopping plurals for singular and plural counts', () => {
    expect(translate('es', 'shopping.list.itemsOne', { count: 1 })).toBe(
      '1 artículo'
    );
    expect(translate('es', 'shopping.list.itemsOther', { count: 0 })).toBe(
      '0 artículos'
    );
    expect(translate('es', 'shopping.list.checkedOne', {
      checked: 1,
      total: 1,
    })).toBe('1 de 1 marcado');
  });
});
