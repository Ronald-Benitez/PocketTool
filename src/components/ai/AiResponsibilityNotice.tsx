import React from 'react';

import { useLanguage } from '@/src/lang/LanguageContext';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { AppText } from '@/src/ui/primitives/AppText';
import { Stack } from '@/src/ui/primitives/Stack';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

type AiResponsibilityNoticeProps = {
  compact?: boolean;
};

export const AiResponsibilityNotice = ({
  compact = false,
}: AiResponsibilityNoticeProps) => {
  const { t } = useLanguage();
  const { colors } = useTheme();

  return (
    <InlineMessage
      variant='warning'
      title={t('ai.responsibility.title')}
      message={t('ai.responsibility.body')}
    >
      <Stack gap='xxs'>
        <AppText
          variant='caption'
          style={{ color: colors.toastWarningText }}
        >
          {t('ai.responsibility.privacy')}
        </AppText>
        {compact ? null : (
          <>
            <AppText
              variant='caption'
              style={{ color: colors.toastWarningText }}
            >
              {t('ai.responsibility.noNetwork')}
            </AppText>
            <AppText
              variant='caption'
              style={{ color: colors.toastWarningText }}
            >
              {t('ai.responsibility.notBackup')}
            </AppText>
            <AppText
              variant='caption'
              style={{ color: colors.toastWarningText }}
            >
              {t('ai.responsibility.notAdvice')}
            </AppText>
          </>
        )}
      </Stack>
    </InlineMessage>
  );
};
