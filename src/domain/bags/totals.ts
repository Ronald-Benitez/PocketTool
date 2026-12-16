export type BagDirection = 'add' | 'subtract';

export type BagItemLike = {
  amount_cents: number;
  direction: string;
};

export const normalizeBagDirection = (direction: string): BagDirection =>
  direction === 'subtract' ? 'subtract' : 'add';

/** Magnitude signed by the item direction. */
export const signedBagAmountCents = (item: BagItemLike): number => {
  const amount = Math.abs(Number(item.amount_cents) || 0);
  return normalizeBagDirection(item.direction) === 'subtract' ? -amount : amount;
};

/** Algebraic sum of every item in the bag. */
export const bagTotalCents = (items: readonly BagItemLike[]): number =>
  items.reduce((total, item) => total + signedBagAmountCents(item), 0);
