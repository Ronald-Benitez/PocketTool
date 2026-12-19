/**
 * Category icon model.
 *
 * Pure and UI-free: the catalog is a list of MaterialIcons names as plain
 * strings, so this module can be used by validation, tests and any UI without
 * importing `@expo/vector-icons`.
 */

export type CategoryIconKind = 'none' | 'preset' | 'emoji' | 'image';

export type CategoryIconInput = {
  kind: CategoryIconKind;
  value?: string | null;
  color?: string | null;
};

export type ResolvedCategoryIcon =
  | { kind: 'preset'; name: string; color: string | null }
  | { kind: 'emoji'; emoji: string; color: string | null }
  | { kind: 'image'; file: string }
  | { kind: 'fallback'; label: string };

export type CategoryIconGroup = {
  key: string;
  icons: readonly string[];
};

/**
 * MaterialIcons names grouped by theme. The UI validates each name against
 * `MaterialIcons.glyphMap` before drawing it and falls back when it is gone.
 */
export const CATEGORY_ICON_GROUPS: readonly CategoryIconGroup[] = [
  {
    key: 'food',
    icons: [
      'restaurant',
      'local-cafe',
      'local-pizza',
      'fastfood',
      'bakery-dining',
      'icecream',
      'liquor',
    ],
  },
  {
    key: 'transport',
    icons: [
      'directions-car',
      'local-gas-station',
      'directions-bus',
      'train',
      'flight',
      'directions-bike',
      'local-taxi',
    ],
  },
  {
    key: 'home',
    icons: [
      'home',
      'lightbulb',
      'water-drop',
      'local-laundry-service',
      'cleaning-services',
      'chair',
      'yard',
    ],
  },
  {
    key: 'health',
    icons: [
      'local-hospital',
      'medical-services',
      'medication',
      'fitness-center',
      'spa',
      'pets',
      'vaccines',
    ],
  },
  {
    key: 'leisure',
    icons: [
      'movie',
      'sports-esports',
      'music-note',
      'celebration',
      'sports-soccer',
      'beach-access',
      'palette',
    ],
  },
  {
    key: 'services',
    icons: ['phone-android', 'wifi', 'electric-bolt', 'build', 'content-cut', 'school', 'work'],
  },
  {
    key: 'money',
    icons: [
      'account-balance-wallet',
      'savings',
      'credit-card',
      'receipt-long',
      'trending-up',
      'attach-money',
      'shopping-cart',
    ],
  },
  {
    key: 'other',
    icons: ['star', 'favorite', 'bookmark', 'label', 'category', 'emoji-emotions', 'more-horiz'],
  },
];

/** Flat catalog used by validation and by the resolver. */
export const CATEGORY_ICON_PRESETS: readonly string[] = CATEGORY_ICON_GROUPS.flatMap(
  (group) => group.icons
);

const presetSet = new Set(CATEGORY_ICON_PRESETS);

export const isCategoryIconPreset = (value: string): boolean => presetSet.has(value);

const isExtendedPictographic = (value: string): boolean =>
  /^\p{Extended_Pictographic}$/u.test(value);

type GraphemeSegmenter = {
  segment: (input: string) => Iterable<{ segment: string }>;
};

type SegmenterConstructor = new (
  locales?: string | string[],
  options?: { granularity?: 'grapheme' | 'word' | 'sentence' }
) => GraphemeSegmenter;

/**
 * First grapheme of a name, used by the fallback badge. Uses `Intl.Segmenter`
 * when the runtime has it and degrades to the first code point otherwise.
 */
export const firstGrapheme = (value: string): string => {
  const text = (value ?? '').trim();
  if (!text) return '?';
  try {
    const Segmenter = (Intl as unknown as { Segmenter?: SegmenterConstructor }).Segmenter;
    if (typeof Segmenter === 'function') {
      const segments = new Segmenter(undefined, { granularity: 'grapheme' }).segment(text);
      for (const item of segments) {
        if (item.segment) return item.segment.toUpperCase();
      }
    }
  } catch {
    // Fall through to the code point fallback.
  }
  const first = Array.from(text)[0] ?? '?';
  return isExtendedPictographic(first) ? first : first.toUpperCase();
};

/**
 * Resolves what the UI should draw for a category. Never throws: unknown
 * presets, empty emojis and missing image files fall back to the first
 * grapheme of the category name.
 */
export const resolveCategoryIcon = (
  category: CategoryIconInput & { category_name: string },
  imageExists?: (file: string) => boolean
): ResolvedCategoryIcon => {
  const value = category.value ?? null;
  const color = category.color ?? null;

  switch (category.kind) {
    case 'preset':
      if (value && presetSet.has(value)) return { kind: 'preset', name: value, color };
      break;
    case 'emoji':
      if (value && value.trim().length > 0) return { kind: 'emoji', emoji: value, color };
      break;
    case 'image':
      if (value) {
        let exists = true;
        if (imageExists) {
          try {
            exists = imageExists(value);
          } catch {
            exists = false;
          }
        }
        if (exists) return { kind: 'image', file: value };
      }
      break;
    default:
      break;
  }

  return { kind: 'fallback', label: firstGrapheme(category.category_name) };
};
