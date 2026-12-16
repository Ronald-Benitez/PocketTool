import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';

import { useAiPromptContext } from '@/src/db/ai/export';
import {
  filterAiBlocksByFeature,
  getAiBlocks,
} from '@/src/domain/ai/blocks';
import { toIsoDate } from '@/src/domain/ai/dates';
import { getPromptTokenState } from '@/src/domain/ai/prompts/fingerprint';
import { buildSystemPrompt } from '@/src/domain/ai/prompts/system';
import {
  buildTaskPrompt,
  getAiTasks,
  type AiTaskDefinition,
} from '@/src/domain/ai/prompts/tasks';
import type { AiTaskId } from '@/src/domain/ai/types';
import { useFeatures } from '@/src/features/store';
import { useLanguage, type TranslationKey } from '@/src/lang/LanguageContext';
import useRecordsStore from '@/src/stores/RecordsStore';
import { Button } from '@/src/ui/actions/Button';
import { Badge } from '@/src/ui/data-display/Badge';
import { SectionCard } from '@/src/ui/data-display/SectionCard';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { LoadingState } from '@/src/ui/feedback/LoadingState';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { Modal } from '@/src/ui/overlays/Modal';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { Screen } from '@/src/ui/primitives/Screen';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { buildAgentPromptFileName } from '@/src/utils/aiFileNames';
import { copyText, shareTextFile } from '@/src/utils/shareText';

import { AiResponsibilityNotice } from './AiResponsibilityNotice';
import { aiBlockLabelKey } from './helpers';

const PROMPT_TOKEN_KEY = 'ai.agent.promptToken';
const PROMPT_COPIED_AT_KEY = 'ai.agent.copiedAt';

type BusyAction = 'copy' | 'share' | 'task' | null;

const errorDetail = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export const AiAgentScreen = () => {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const router = useRouter();
  const enabled = useFeatures((state) => state.enabled);
  const activeGroup = useRecordsStore((state) => state.group);
  const {
    context,
    promptToken,
    loading,
    error,
    reload,
  } = useAiPromptContext();

  const [storedToken, setStoredToken] = useState<string | null>(null);
  const [copiedAt, setCopiedAt] = useState<string | null>(null);
  const [storageLoaded, setStorageLoaded] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [busy, setBusy] = useState<BusyAction>(null);
  const reloadContextRef = useRef(reload);
  reloadContextRef.current = reload;

  useFocusEffect(
    useCallback(() => {
      void reloadContextRef.current();
    }, [])
  );

  useEffect(() => {
    let active = true;
    void Promise.all([
      AsyncStorage.getItem(PROMPT_TOKEN_KEY),
      AsyncStorage.getItem(PROMPT_COPIED_AT_KEY),
    ])
      .then(([token, date]) => {
        if (!active) return;
        setStoredToken(token);
        setCopiedAt(date);
      })
      .catch(() => {
        // The prompt can still be copied even if the saved token is missing.
      })
      .finally(() => {
        if (active) setStorageLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const tasks = useMemo(() => getAiTasks(enabled), [enabled]);
  const availableBlockIds = useMemo(
    () => getAiBlocks(enabled).map((block) => block.id),
    [enabled]
  );
  const prompt = useMemo(
    () =>
      context && promptToken
        ? buildSystemPrompt({
            locale: language,
            context,
            promptToken,
            enabled,
            blocks: availableBlockIds,
          })
        : '',
    [availableBlockIds, context, enabled, language, promptToken]
  );
  const tokenState = getPromptTokenState(storedToken, promptToken);
  const neverCopied = storageLoaded && !storedToken;
  const copiedDate =
    copiedAt && Number.isFinite(Number(copiedAt))
      ? toIsoDate(Number(copiedAt))
      : null;

  const rememberCopy = useCallback(async () => {
    const timestamp = String(Date.now());
    await AsyncStorage.multiSet([
      [PROMPT_TOKEN_KEY, promptToken],
      [PROMPT_COPIED_AT_KEY, timestamp],
    ]);
    setStoredToken(promptToken);
    setCopiedAt(timestamp);
  }, [promptToken]);

  const handleCopy = useCallback(async () => {
    if (!prompt) return;
    setBusy('copy');
    try {
      await copyText(prompt);
      await rememberCopy();
      showToast({
        message: t('ai.agent.updatedToast'),
        type: 'success',
      });
    } catch (caught) {
      showToast({
        message: __DEV__
          ? `${t('ai.export.errorBody')}\n${errorDetail(caught)}`
          : t('ai.export.errorBody'),
        type: 'error',
      });
    } finally {
      setBusy(null);
    }
  }, [prompt, rememberCopy, showToast, t]);

  const handleShare = async () => {
    if (!prompt) return;
    setBusy('share');
    try {
      await shareTextFile({
        text: prompt,
        fileName: buildAgentPromptFileName(Date.now()),
        mimeType: 'text/markdown',
      });
      showToast({
        message: t('ai.agent.sharedToast'),
        type: 'success',
      });
    } catch (caught) {
      showToast({
        message: __DEV__
          ? `${t('ai.export.errorBody')}\n${errorDetail(caught)}`
          : t('ai.export.errorBody'),
        type: 'error',
      });
    } finally {
      setBusy(null);
    }
  };

  const buildTaskText = useCallback(
    (taskId: AiTaskId): string =>
      context && promptToken
        ? buildTaskPrompt(taskId, {
            locale: language,
            context,
            promptToken,
            enabled,
            now: Date.now(),
          })
        : '',
    [context, enabled, language, promptToken]
  );

  const handleCopyTask = async (taskId: AiTaskId) => {
    const text = buildTaskText(taskId);
    if (!text) return;
    setBusy('task');
    try {
      await copyText(text);
      showToast({
        message: t('ai.agent.copiedTaskToast'),
        type: 'success',
      });
    } catch (caught) {
      showToast({
        message: __DEV__
          ? `${t('ai.export.errorBody')}\n${errorDetail(caught)}`
          : t('ai.export.errorBody'),
        type: 'error',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleExportTask = (task: AiTaskDefinition) => {
    const blocks = filterAiBlocksByFeature(
      task.recommendedBlocks,
      enabled
    );
    const groupRef =
      typeof activeGroup?.id === 'number' ? `Groups:${activeGroup.id}` : '';
    router.push({
      pathname: '/(ai)',
      params: {
        blocks: blocks.join(','),
        groups: groupRef,
      },
    } as never);
  };

  return (
    <Screen scroll edges={['left', 'right']}>
      <Stack gap='lg'>
        <Stack gap='xs'>
          <AppText variant='title'>{t('ai.agent.title')}</AppText>
          <AppText color='muted'>{t('ai.agent.description')}</AppText>
        </Stack>

        <AiResponsibilityNotice compact />

        <SectionCard
          title={t('ai.agent.title')}
          subtitle={t('ai.agent.description')}
          icon={
            <MaterialIcons
              name='smart-toy'
              size={20}
              color={colors.primary}
            />
          }
        >
          {loading || !storageLoaded ? (
            <LoadingState message={t('ai.agent.contextLoading')} />
          ) : error ? (
            <Stack gap='sm'>
              <InlineMessage
                variant='error'
                message={
                  __DEV__
                    ? `${t('ai.agent.contextError')}\n${errorDetail(error)}`
                    : t('ai.agent.contextError')
                }
              />
              <Button
                label={t('ai.agent.contextRetry')}
                variant='outline'
                size='sm'
                onPress={() => void reload()}
              />
            </Stack>
          ) : (
            <Stack gap='md'>
              <Row justify='space-between' align='center' gap='sm'>
                <Badge
                  label={
                    neverCopied
                      ? t('ai.agent.notCopied')
                      : tokenState === 'updated'
                        ? t('ai.agent.updated')
                        : t('ai.agent.stale')
                  }
                  tone={
                    neverCopied
                      ? 'neutral'
                      : tokenState === 'updated'
                        ? 'success'
                        : 'warning'
                  }
                />
                <AppText variant='caption' color='muted'>
                  {t('ai.agent.token')}: {promptToken || '—'}
                </AppText>
              </Row>

              <Row justify='space-between' align='center' gap='sm'>
                <AppText variant='caption' color='muted'>
                  {t('ai.agent.copiedAt')}
                </AppText>
                <AppText variant='caption' color='muted'>
                  {copiedDate
                    ? t('ai.agent.copiedAtValue', { date: copiedDate })
                    : t('ai.agent.neverCopied')}
                </AppText>
              </Row>

              <InlineMessage
                variant={
                  neverCopied
                    ? 'info'
                    : tokenState === 'updated'
                      ? 'success'
                      : 'warning'
                }
                title={
                  neverCopied
                    ? t('ai.agent.notCopied')
                    : tokenState === 'updated'
                      ? t('ai.agent.updated')
                      : t('ai.agent.stale')
                }
                message={
                  neverCopied
                    ? t('ai.agent.notCopiedDescription')
                    : tokenState === 'updated'
                      ? t('ai.agent.updatedDescription')
                      : t('ai.agent.staleDescription')
                }
              />

              <InlineMessage
                variant='warning'
                message={t('ai.agent.reenter')}
              />

              <Row gap='sm'>
                <Button
                  label={t('ai.agent.copy')}
                  variant={
                    neverCopied || tokenState === 'stale' ? 'outline' : 'primary'
                  }
                  size='sm'
                  loading={busy === 'copy'}
                  disabled={!prompt || busy !== null}
                  onPress={() => void handleCopy()}
                  style={{ flex: 1 }}
                />
                <Button
                  label={t('ai.agent.share')}
                  variant='outline'
                  size='sm'
                  loading={busy === 'share'}
                  disabled={!prompt || busy !== null}
                  onPress={() => void handleShare()}
                  style={{ flex: 1 }}
                />
              </Row>

              <Row gap='sm'>
                <Button
                  label={t('ai.agent.preview')}
                  variant='outline'
                  size='sm'
                  disabled={!prompt}
                  onPress={() => setPreviewVisible(true)}
                  style={{ flex: 1 }}
                />
                <Button
                  label={t('ai.agent.updateAndCopy')}
                  variant={
                    neverCopied || tokenState === 'stale' ? 'primary' : 'outline'
                  }
                  size='sm'
                  loading={busy === 'copy'}
                  disabled={!prompt || busy !== null}
                  onPress={() => void handleCopy()}
                  style={{ flex: 1 }}
                />
              </Row>
            </Stack>
          )}
        </SectionCard>

        <SectionCard
          title={t('ai.agent.tasksTitle')}
          subtitle={t('ai.agent.tasksDescription')}
          icon={
            <MaterialIcons
              name='assignment'
              size={20}
              color={colors.primary}
            />
          }
        >
          <Stack gap='md'>
            <InlineMessage
              variant='warning'
              title={t('ai.agent.decisionTitle')}
              message={t('ai.agent.decisionNotice')}
            />

            {tasks.map((task) => {
              const blocks = filterAiBlocksByFeature(
                task.recommendedBlocks,
                enabled
              );
              return (
                <Surface
                  key={task.id}
                  variant='outlined'
                  padding='md'
                >
                  <Stack gap='sm'>
                    <Stack gap='xxs'>
                      <AppText variant='label'>
                        {t(`ai.tasks.${task.id}.title` as TranslationKey)}
                      </AppText>
                      <AppText variant='caption' color='muted'>
                        {t(
                          `ai.tasks.${task.id}.description` as TranslationKey
                        )}
                      </AppText>
                    </Stack>

                    <AppText variant='caption' color='muted'>
                      {t('ai.agent.blocksTitle')}
                    </AppText>
                    <Row gap='xs' wrap>
                      {blocks.map((block) => (
                        <Badge
                          key={block}
                          label={t(aiBlockLabelKey(block))}
                          tone='neutral'
                          size='sm'
                        />
                      ))}
                    </Row>

                    <Row gap='sm'>
                      <Button
                        label={t('ai.agent.copyPrompt')}
                        variant='outline'
                        size='sm'
                        loading={busy === 'task'}
                        disabled={!context || busy !== null}
                        onPress={() => void handleCopyTask(task.id)}
                        style={{ flex: 1 }}
                      />
                      <Button
                        label={t('ai.agent.exportDataForTask')}
                        variant='outline'
                        size='sm'
                        disabled={busy !== null}
                        onPress={() => handleExportTask(task)}
                        style={{ flex: 1 }}
                      />
                    </Row>

                    {task.decision ? (
                      <InlineMessage
                        variant='info'
                        message={t('ai.agent.decisionNotice')}
                      />
                    ) : null}
                  </Stack>
                </Surface>
              );
            })}
          </Stack>
        </SectionCard>
      </Stack>

      <Modal
        visible={previewVisible}
        onClose={() => setPreviewVisible(false)}
        title={t('ai.agent.previewTitle')}
        scrollable
        footer={
          <Row style={{ flex: 1 }} gap='sm'>
            <Button
              label={t('ai.agent.previewCopy')}
              size='sm'
              loading={busy === 'copy'}
              disabled={!prompt || busy !== null}
              onPress={() => void handleCopy()}
              style={{ flex: 1 }}
            />
            <Button
              label={t('close')}
              variant='outline'
              size='sm'
              onPress={() => setPreviewVisible(false)}
              style={{ flex: 1 }}
            />
          </Row>
        }
      >
        <Stack gap='sm'>
          <AppText color='muted'>{t('ai.agent.previewDescription')}</AppText>
          <AppText variant='caption' color='muted'>
            {t('ai.agent.token')}: {promptToken || '—'}
          </AppText>
          <AppText variant='caption' selectable moneyCapture={false}>
            {prompt}
          </AppText>
        </Stack>
      </Modal>
    </Screen>
  );
};
