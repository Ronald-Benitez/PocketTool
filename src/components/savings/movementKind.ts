const KNOWN_MOVEMENT_KINDS = [
  'initial',
  'deposit',
  'withdrawal',
  'interest',
  'adjustment',
  'payment',
] as const;

/** Returns a translation key, or a readable fallback for imported kinds. */
export const movementKindKey = (kind: string) =>
  KNOWN_MOVEMENT_KINDS.includes(kind as (typeof KNOWN_MOVEMENT_KINDS)[number])
    ? `savings.movement.kinds.${kind}`
    : 'savings.movement.kinds.other';
