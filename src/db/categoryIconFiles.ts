/**
 * Pure helpers for category icon image names.
 *
 * They live apart from `categoryIcons.ts` (which imports `expo-file-system`)
 * so the naming rules can be tested without the native module.
 */

export const CATEGORY_ICON_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'] as const;

export type CategoryIconImageExtension = (typeof CATEGORY_ICON_IMAGE_EXTENSIONS)[number];

const EXTENSIONS = new Set<string>(CATEGORY_ICON_IMAGE_EXTENSIONS);

/** Same file-name shape accepted by `categoryInputSchema` for image icons. */
export const CATEGORY_ICON_IMAGE_NAME_PATTERN =
  /^[a-z0-9][a-z0-9-]*\.(jpg|jpeg|png|webp)$/;

export const isCategoryIconImageName = (value: unknown): value is string =>
  typeof value === 'string' && CATEGORY_ICON_IMAGE_NAME_PATTERN.test(value);

/**
 * Normalizes a mime type, file name or URI to one of the supported
 * extensions. Anything unknown (for example `image/heic`) falls back to `jpg`.
 */
export const normalizeCategoryIconImageExtension = (
  source?: string | null
): CategoryIconImageExtension => {
  if (!source) return 'jpg';
  const clean = source.toLowerCase().split(/[?#]/, 1)[0] ?? '';
  const base = clean.slice(clean.lastIndexOf('/') + 1);
  const dot = base.lastIndexOf('.');
  const candidate = dot >= 0 ? base.slice(dot + 1) : base;
  if (candidate === 'jpe') return 'jpeg';
  return EXTENSIONS.has(candidate)
    ? (candidate as CategoryIconImageExtension)
    : 'jpg';
};

/** Builds the unique file name stored in `Categories.icon_value`. */
export const buildCategoryIconImageName = (
  timestamp: number,
  random: string,
  extension: CategoryIconImageExtension
): string => {
  const cleanRandom =
    random.replace(/[^a-z0-9]/gi, '').toLowerCase() || '0';
  return `cat-${Math.trunc(timestamp)}-${cleanRandom}.${extension}`;
};
