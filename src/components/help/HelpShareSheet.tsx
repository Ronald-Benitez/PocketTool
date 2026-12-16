import React, { useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { useLanguage } from '@/src/lang/LanguageContext';
import {
  buildHelpCollectionMarkdown,
  buildHelpTopicMarkdown,
} from '@/src/help/share';
import type { HelpTopic } from '@/src/help/types';
import { copyText, shareTextFile } from '@/src/utils/shareText';
import { Button } from '@/src/ui/actions/Button';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { Modal } from '@/src/ui/overlays/Modal';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';

type HelpShareSheetProps = {
  visible: boolean;
  topic?: HelpTopic;
  topics?: HelpTopic[];
  title?: string;
  onClose: () => void;
};

type ShareAction = 'copy' | 'share' | null;

export const HelpShareSheet = ({
  visible,
  topic,
  topics,
  title,
  onClose,
}: HelpShareSheetProps) => {
  const { t, language } = useLanguage();
  const { showToast } = useToast();
  const [action, setAction] = useState<ShareAction>(null);

  const markdown = useMemo(() => {
    if (topics && topics.length > 0) {
      return buildHelpCollectionMarkdown(
        topics,
        t,
        language,
        title ?? t('help.share.completeMarkdownTitle')
      );
    }
    if (!topic) return '';
    return buildHelpTopicMarkdown(topic, t, language);
  }, [language, t, title, topic, topics]);

  const handleCopy = async () => {
    setAction('copy');
    try {
      await copyText(markdown);
      showToast({ message: t('help.share.copied'), type: 'success' });
    } catch {
      showToast({ message: t('help.share.copyError'), type: 'error' });
    } finally {
      setAction(null);
    }
  };

  const handleShare = async () => {
    setAction('share');
    try {
      await shareTextFile({
        text: markdown,
        fileName: `pockettool-ayuda-${
          topics && topics.length > 0 ? 'completa' : topic?.id ?? 'tema'
        }.md`,
        mimeType: 'text/markdown',
      });
      showToast({ message: t('help.share.shared'), type: 'success' });
    } catch {
      showToast({ message: t('help.share.shareError'), type: 'error' });
    } finally {
      setAction(null);
    }
  };

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={t('help.share.title')}
      closeLabel={t('help.share.close')}
      scrollable
      footer={
        <Row gap='sm' style={{ flex: 1 }}>
          <Button
            label={t('help.share.copy')}
            variant='outline'
            size='sm'
            loading={action === 'copy'}
            disabled={action !== null}
            onPress={handleCopy}
            style={{ flex: 1 }}
          />
          <Button
            label={t('help.share.share')}
            size='sm'
            loading={action === 'share'}
            disabled={action !== null}
            onPress={handleShare}
            style={{ flex: 1 }}
          />
          <Button
            label={t('help.share.close')}
            variant='ghost'
            size='sm'
            disabled={action !== null}
            onPress={onClose}
            style={{ flex: 1 }}
          />
        </Row>
      }
    >
      <Stack gap='md'>
        <AppText color='muted'>{t('help.share.subtitle')}</AppText>

        <Surface variant='muted' padding='md'>
          <Stack gap='xs'>
            <AppText variant='label'>{t('help.share.previewLabel')}</AppText>
            <AppText
              selectable
              variant='caption'
              style={{
                fontFamily: Platform.select({
                  ios: 'Menlo',
                  android: 'monospace',
                  default: 'monospace',
                }),
              }}
            >
              {markdown}
            </AppText>
          </Stack>
        </Surface>

        <InlineMessage
          variant='info'
          title={t('help.share.privacyTitle')}
          message={t('help.share.privacy')}
        />
      </Stack>
    </Modal>
  );
};
