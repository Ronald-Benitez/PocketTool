export type ExtractedDate = {
  date: number;
  matched: string | null;
};

const startOfDay = (value: Date): number =>
  new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();

const RELATIVE_DATES: [RegExp, number][] = [
  [/\banteayer\b/, -2],
  [/\bayer\b/, -1],
  [/\bhoy\b/, 0],
  [/\byesterday\b/, -1],
  [/\btoday\b/, 0],
];

/**
 * Finds an explicit date (`dd/mm`, `dd/mm/yyyy`, `dd-mm`) or a relative word
 * (`hoy`, `ayer`, `anteayer`, `today`, `yesterday`) in already normalized text.
 */
export const extractDate = (
  normalizedText: string,
  now: number
): ExtractedDate => {
  const base = new Date(now);
  const explicit = normalizedText.match(
    /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/
  );
  if (explicit) {
    const day = Number(explicit[1]);
    const month = Number(explicit[2]);
    let year = explicit[3] ? Number(explicit[3]) : base.getFullYear();
    if (year < 100) year += 2000;
    const candidate = new Date(year, month - 1, day);
    if (
      candidate.getFullYear() === year &&
      candidate.getMonth() === month - 1 &&
      candidate.getDate() === day
    ) {
      return { date: candidate.getTime(), matched: explicit[0] };
    }
  }

  for (const [pattern, offset] of RELATIVE_DATES) {
    const match = normalizedText.match(pattern);
    if (match) {
      if (offset === 0) return { date: now, matched: match[0] };
      const day = new Date(
        base.getFullYear(),
        base.getMonth(),
        base.getDate() + offset
      );
      return { date: startOfDay(day), matched: match[0] };
    }
  }

  return { date: now, matched: null };
};
