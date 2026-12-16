export type SavingMovementOrder = 'asc' | 'desc';

type SavingMovementLike = {
  kind: string;
  change_date: number;
};

/**
 * Orders savings movements by date. The initial balance wins only when dates
 * tie, so an edited opening date moves the row to its real position in both
 * the chart and the history list.
 */
export const sortSavingMovements = <T extends SavingMovementLike>(
  movements: readonly T[],
  order: SavingMovementOrder = 'asc'
): T[] =>
  [...movements].sort((left, right) => {
    const byDate = left.change_date - right.change_date;
    if (byDate !== 0) return order === 'asc' ? byDate : -byDate;
    if (left.kind === 'initial') return -1;
    if (right.kind === 'initial') return 1;
    return 0;
  });
