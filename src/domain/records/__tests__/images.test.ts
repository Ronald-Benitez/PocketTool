import {
  DEFAULT_RECORD_IMAGE_QUALITY,
  MAX_RECORD_IMAGES,
  RECORD_IMAGE_QUALITY_OPTIONS,
  buildRecordImageFileName,
  isRecordImageFileName,
  isRecordImageQuality,
} from '../images';

describe('record image file names', () => {
  it('accepts the same shape stored in the database', () => {
    expect(isRecordImageFileName('rec-1000-abc123.jpg')).toBe(true);
    expect(isRecordImageFileName('rec-1000-abc123.webp')).toBe(true);
    expect(isRecordImageFileName('cat-1000-abc123.jpg')).toBe(true);
  });

  it('rejects traversal, heic and empty names', () => {
    expect(isRecordImageFileName('../evil.jpg')).toBe(false);
    expect(isRecordImageFileName('rec.heic')).toBe(false);
    expect(isRecordImageFileName('')).toBe(false);
    expect(isRecordImageFileName('rec 1.jpg')).toBe(false);
  });

  it('builds unique names and normalizes unknown extensions to jpg', () => {
    expect(buildRecordImageFileName('photo.jpg', 1000, 'abc123')).toBe(
      'rec-1000-abc123.jpg'
    );
    expect(buildRecordImageFileName('photo.HEIC', 1000, 'abc123')).toBe(
      'rec-1000-abc123.jpg'
    );
    expect(buildRecordImageFileName('file:///tmp/x.png', 2000, 'def')).toBe(
      'rec-2000-def.png'
    );
  });
});

describe('record image quality presets', () => {
  it('defaults to the balanced preset', () => {
    expect(DEFAULT_RECORD_IMAGE_QUALITY).toBe('balanced');
    expect(RECORD_IMAGE_QUALITY_OPTIONS.balanced).toEqual({
      maxSide: 1920,
      compress: 0.65,
    });
  });

  it('keeps every preset from growing', () => {
    expect(RECORD_IMAGE_QUALITY_OPTIONS.original.maxSide).toBeNull();
    const balanced = RECORD_IMAGE_QUALITY_OPTIONS.balanced.maxSide!;
    const compact = RECORD_IMAGE_QUALITY_OPTIONS.compact.maxSide!;
    expect(compact).toBeLessThan(balanced);
    expect(RECORD_IMAGE_QUALITY_OPTIONS.compact.compress!).toBeLessThan(
      RECORD_IMAGE_QUALITY_OPTIONS.balanced.compress!
    );
  });

  it('guards stored values', () => {
    expect(isRecordImageQuality('balanced')).toBe(true);
    expect(isRecordImageQuality('original')).toBe(true);
    expect(isRecordImageQuality('compact')).toBe(true);
    expect(isRecordImageQuality('huge')).toBe(false);
    expect(isRecordImageQuality(undefined)).toBe(false);
  });

  it('caps images per record', () => {
    expect(MAX_RECORD_IMAGES).toBe(10);
  });
});
