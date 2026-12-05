import type { RecordView } from '@/src/interfaces/schema';

type RecordWithJoinedType = Pick<RecordView, 'effect'> & {
  RecordTypes?: { effect?: string | null } | null;
};

/**
 * Records joined with RecordTypes keep the effect under `RecordTypes.effect`.
 * Repositories that do not flatten the join must still expose the same value to
 * the UI, so this helper prefers the flattened field and falls back to the
 * joined relation.
 */
export const recordEffect = (
  record: RecordWithJoinedType
): string | null => record.effect ?? record.RecordTypes?.effect ?? null;
