export const SHOPPING_UNITS = ['unit', 'kg', 'lb', 'l', 'ml', 'g'] as const;

export type ShoppingUnit = (typeof SHOPPING_UNITS)[number];

const UNIT_ALIASES: Record<string, ShoppingUnit> = {
  u: 'unit',
  unidad: 'unit',
  unidades: 'unit',
  unit: 'unit',
  units: 'unit',
  each: 'unit',
  ea: 'unit',
  kg: 'kg',
  kgs: 'kg',
  kilogram: 'kg',
  kilogramo: 'kg',
  kilogramos: 'kg',
  lb: 'lb',
  lbs: 'lb',
  pound: 'lb',
  pounds: 'lb',
  l: 'l',
  lt: 'l',
  lts: 'l',
  liter: 'l',
  liters: 'l',
  litro: 'l',
  litros: 'l',
  ml: 'ml',
  milliliter: 'ml',
  mililitro: 'ml',
  g: 'g',
  gr: 'g',
  gram: 'g',
  gramo: 'g',
  gramos: 'g',
};

export const isShoppingUnit = (
  value: string | null | undefined
): value is ShoppingUnit =>
  value != null && (SHOPPING_UNITS as readonly string[]).includes(value);

/**
 * Maps known unit aliases to the canonical code. Unknown values are returned
 * trimmed so the UI can show them as-is instead of a missing translation key.
 */
export const normalizeShoppingUnit = (
  value: string | null | undefined
): string | null => {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return UNIT_ALIASES[trimmed.toLowerCase()] ?? trimmed;
};

export const formatQuantity = (quantity: number): string => {
  if (!Number.isFinite(quantity)) return '';
  return String(Math.round(quantity * 1000) / 1000);
};

export const parseQuantityInput = (value: string): number | null => {
  const normalized = value.trim().replace(',', '.');
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};
