import { tokenize } from './normalize';
import type {
  QuickRecordCandidate,
  QuickRecordCatalogs,
  QuickRecordHistoryEntry,
} from './types';

export type MethodTypeProfile = {
  typeId: number;
  share: number;
  samples: number;
};

export type ConceptHistoryStats = {
  samples: number;
  amount: {
    amountCents: number;
    count: number;
    share: number;
    strong: boolean;
  } | null;
  category: {
    suggestedId: number | null;
    candidates: QuickRecordCandidate[];
  } | null;
  paymentMethod: {
    id: number;
    share: number;
    strong: boolean;
  } | null;
  recordType: {
    id: number;
    share: number;
    strong: boolean;
  } | null;
};

const MIN_CONCEPT_SAMPLES = 3;

/**
 * Maps each payment method to the record type it is most often used with.
 * Used to pick "Credit expense" vs "Debit expense" for the same '-' effect.
 */
export const buildMethodTypeProfiles = (
  history: QuickRecordHistoryEntry[]
): Map<number, MethodTypeProfile> => {
  const byMethod = new Map<number, Map<number, number>>();
  const totals = new Map<number, number>();

  for (const row of history) {
    if (row.paymentMethodId == null || row.recordTypeId == null) continue;
    const counts = byMethod.get(row.paymentMethodId) ?? new Map<number, number>();
    counts.set(row.recordTypeId, (counts.get(row.recordTypeId) ?? 0) + 1);
    byMethod.set(row.paymentMethodId, counts);
    totals.set(row.paymentMethodId, (totals.get(row.paymentMethodId) ?? 0) + 1);
  }

  const profiles = new Map<number, MethodTypeProfile>();
  for (const [methodId, counts] of byMethod) {
    const samples = totals.get(methodId) ?? 0;
    if (samples < MIN_CONCEPT_SAMPLES) continue;
    let bestType: number | null = null;
    let bestCount = 0;
    let secondCount = 0;
    for (const [typeId, count] of counts) {
      if (count > bestCount) {
        secondCount = bestCount;
        bestCount = count;
        bestType = typeId;
      } else if (count > secondCount) {
        secondCount = count;
      }
    }
    if (bestType === null) continue;
    profiles.set(methodId, {
      typeId: bestType,
      share: bestCount / samples,
      samples,
    });
  }
  return profiles;
};

export const buildTypeUsageCounts = (
  history: QuickRecordHistoryEntry[]
): Map<number, number> => {
  const counts = new Map<number, number>();
  for (const row of history) {
    if (row.recordTypeId == null) continue;
    counts.set(row.recordTypeId, (counts.get(row.recordTypeId) ?? 0) + 1);
  }
  return counts;
};



/**
 * Learns from past records whose names contain all the input concept tokens as
 * whole tokens (so "pan" never matches "Empanada").
 *
 * Conservative on purpose:
 * - needs at least 3 matching records;
 * - only suggests amount with a unique mode (>=40% and >=3 rows);
 * - only suggests payment/category/type with a clear non-tied leader.
 */
export const analyzeConceptHistory = (
  conceptTokens: string[],
  history: QuickRecordHistoryEntry[],
  catalogs: QuickRecordCatalogs
): ConceptHistoryStats | null => {
  const meaningful = conceptTokens.filter((token) => token.length >= 2);
  if (meaningful.length === 0 || history.length === 0) return null;

  const matchedRows = history
    .filter((row) => row.amountCents > 0 && row.name.trim())
    .filter((row) => {
      const histSet = new Set(tokenize(row.name));
      return meaningful.every((token) => histSet.has(token));
    })
    .map((row, index) => ({
      row,
      sortKey:
        typeof row.date === 'number' && Number.isFinite(row.date)
          ? row.date
          : -index,
    }))
    .sort((left, right) => right.sortKey - left.sortKey);

  // Unweighted counts over recent matching rows; ties break by most recent.
  const categoryCounts = new Map<number, number>();
  const paymentCounts = new Map<number, number>();
  const typeCounts = new Map<number, number>();
  const amountCounts = new Map<number, number>();
  const firstSeenRank = new Map<string, number>();

  let samples = 0;
  matchedRows.forEach(({ row }, rank) => {
    samples += 1;
    const track = (prefix: string, map: Map<number, number>, id: number) => {
      map.set(id, (map.get(id) ?? 0) + 1);
      const key = `${prefix}${id}`;
      if (!firstSeenRank.has(key)) firstSeenRank.set(key, rank);
    };
    if (row.categoryId != null) track('c', categoryCounts, row.categoryId);
    if (row.paymentMethodId != null) track('p', paymentCounts, row.paymentMethodId);
    if (row.recordTypeId != null) track('t', typeCounts, row.recordTypeId);
    track('a', amountCounts, row.amountCents);
  });

  if (samples < MIN_CONCEPT_SAMPLES) return null;

  const sortByCountThenRecent = (
    map: Map<number, number>,
    prefix: string
  ): [number, number][] =>
    [...map.entries()].sort((left, right) => {
      if (right[1] !== left[1]) return right[1] - left[1];
      return (
        (firstSeenRank.get(`${prefix}${left[0]}`) ?? 9999) -
        (firstSeenRank.get(`${prefix}${right[0]}`) ?? 9999)
      );
    });

  const catSorted = sortByCountThenRecent(categoryCounts, 'c');
  const catNameById = new Map(catalogs.categories.map((c) => [c.id, c.name]));
  const topCatCount = catSorted[0]?.[1] ?? 0;
  const categoryCandidates: QuickRecordCandidate[] = catSorted
    .slice(0, 2)
    .map(([id]) => ({ id, name: catNameById.get(id) ?? '' }))
    .filter((candidate) => Boolean(candidate.name));

  const category =
    catSorted.length > 0
      ? {
          suggestedId:
            topCatCount / samples >= 0.45 ? catSorted[0][0] : null,
          candidates: categoryCandidates,
        }
      : null;

  const paySorted = sortByCountThenRecent(paymentCounts, 'p');
  const topPay = paySorted[0];
  const paymentMethod = topPay
    ? {
        id: topPay[0],
        share: topPay[1] / samples,
        strong: topPay[1] * 2 >= samples && topPay[1] > (paySorted[1]?.[1] ?? 0),
      }
    : null;

  const typeSorted = sortByCountThenRecent(typeCounts, 't');
  const topType = typeSorted[0];
  const recordType = topType
    ? {
        id: topType[0],
        share: topType[1] / samples,
        strong: topType[1] * 2 >= samples && topType[1] > (typeSorted[1]?.[1] ?? 0),
      }
    : null;

  const amountSorted = sortByCountThenRecent(amountCounts, 'a');
  const topAmount = amountSorted[0];
  const amount = topAmount
    ? {
        amountCents: topAmount[0],
        count: topAmount[1],
        share: topAmount[1] / samples,
        strong: topAmount[1] >= 2 && topAmount[1] / samples >= 0.25,
      }
    : null;

  return {
    samples,
    amount,
    category,
    paymentMethod,
    recordType,
  };
};
