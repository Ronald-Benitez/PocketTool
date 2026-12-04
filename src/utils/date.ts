export type DateInput = number | Date | null | undefined;

const toDate = (value: DateInput): Date | null => {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** Formats a date with the app language instead of the device locale. */
export const formatDate = (
  value: DateInput,
  language: string,
  options?: Intl.DateTimeFormatOptions
): string => {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleDateString(
    language,
    options ?? { day: '2-digit', month: '2-digit', year: 'numeric' }
  );
};

/** Formats a date and time with the app language instead of the device locale. */
export const formatDateTime = (
  value: DateInput,
  language: string,
  options?: Intl.DateTimeFormatOptions
): string => {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleString(
    language,
    options ?? {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }
  );
};
