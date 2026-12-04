import { useCallback } from 'react';

import { useLanguage } from '@/src/lang/LanguageContext';
import { formatDate, formatDateTime } from '@/src/utils/date';

/** Returns date formatters bound to the app language. */
export const useFormatDate = () => {
  const { language } = useLanguage();

  const date = useCallback(
    (
      value: number | Date | null | undefined,
      options?: Intl.DateTimeFormatOptions
    ) => formatDate(value, language, options),
    [language]
  );

  const dateTime = useCallback(
    (
      value: number | Date | null | undefined,
      options?: Intl.DateTimeFormatOptions
    ) => formatDateTime(value, language, options),
    [language]
  );

  return { formatDate: date, formatDateTime: dateTime, language };
};
