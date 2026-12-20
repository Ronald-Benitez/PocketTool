/**
 * Reglas puras de las imágenes adjuntas a un registro: whitelist de nombres,
 * límite por registro y presets de optimización. Sin IO para poder probarse en
 * Jest y compartirse entre la validación, el almacenamiento y la UI.
 */

export const MAX_RECORD_IMAGES = 10;

export const RECORD_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'] as const;

/** Same file-name shape accepted by `recordImageInputSchema`. */
export const RECORD_IMAGE_FILE_PATTERN = /^[a-z0-9][a-z0-9-]*\.(jpg|jpeg|png|webp)$/;

export const isRecordImageFileName = (value: string): boolean =>
  RECORD_IMAGE_FILE_PATTERN.test(value);

const normalizeExtension = (source: string): (typeof RECORD_IMAGE_EXTENSIONS)[number] => {
  const match = /\.([a-z0-9]+)$/i.exec(source.split('?')[0] ?? '');
  const extension = match?.[1]?.toLowerCase() ?? '';
  return (RECORD_IMAGE_EXTENSIONS as readonly string[]).includes(extension)
    ? (extension as (typeof RECORD_IMAGE_EXTENSIONS)[number])
    : 'jpg';
};

/**
 * Builds the stored file name. Only the name lives in the database; the
 * absolute path is resolved on every access because the iOS container changes
 * between installs.
 */
export const buildRecordImageFileName = (
  source: string,
  now: number = Date.now(),
  random: string = Math.random().toString(36).slice(2, 8)
): string => `rec-${now}-${random}.${normalizeExtension(source)}`;

export type RecordImageQuality = 'original' | 'balanced' | 'compact';

export type RecordImageQualityOption = {
  /** Longest side in pixels; null keeps the original size. */
  maxSide: number | null;
  /** JPEG compression 0..1; null keeps the original encoding. */
  compress: number | null;
};

export const DEFAULT_RECORD_IMAGE_QUALITY: RecordImageQuality = 'balanced';

export const RECORD_IMAGE_QUALITY_OPTIONS: Record<
  RecordImageQuality,
  RecordImageQualityOption
> = {
  original: { maxSide: null, compress: null },
  balanced: { maxSide: 1920, compress: 0.65 },
  compact: { maxSide: 1280, compress: 0.5 },
};

export const RECORD_IMAGE_QUALITY_VALUES = [
  'original',
  'balanced',
  'compact',
] as const;

export const isRecordImageQuality = (
  value: unknown
): value is RecordImageQuality =>
  typeof value === 'string' &&
  (RECORD_IMAGE_QUALITY_VALUES as readonly string[]).includes(value);
