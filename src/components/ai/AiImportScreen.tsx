import React, { useEffect, useMemo, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { useAiPromptContext } from '@/src/db/ai/export';
import {
  useAiImport,
  type AiImportApplyResult,
  type AiImportPreview,
} from '@/src/db/ai/import';
import {
  createPreImportBackup,
  useDBExport,
} from '@/src/db/utils/export-db';
import { getAiBlocks } from '@/src/domain/ai/blocks';
import { isAiImportError } from '@/src/domain/ai/errors';
import { parseAiEnvelope } from '@/src/domain/ai/contract';
import type { AiBlockId, AiErrorCode } from '@/src/domain/ai/types';
import { useFeatures } from '@/src/features/store';
import { useLanguage, type TranslationKey } from '@/src/lang/LanguageContext';
import { Button } from '@/src/ui/actions/Button';
import { LinkButton } from '@/src/ui/actions/LinkButton';
import { Badge } from '@/src/ui/data-display/Badge';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { SectionCard } from '@/src/ui/data-display/SectionCard';
import { EmptyState } from '@/src/ui/feedback/EmptyState';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { LoadingState } from '@/src/ui/feedback/LoadingState';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { SwitchField } from '@/src/ui/forms/SwitchField';
import { TextField } from '@/src/ui/forms/TextField';
import { ConfirmDialog } from '@/src/ui/overlays/Dialog';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { Screen } from '@/src/ui/primitives/Screen';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { pickTextFile } from '@/src/utils/shareText';

import { AiResponsibilityNotice } from './AiResponsibilityNotice';
import {
  AI_BLOCK_ROUTES,
  aiBlockLabelKey,
  isSqlDocument,
} from './helpers';

type InvalidPreviewState = {
  status: 'invalid';
  messageKey: TranslationKey;
  code?: AiErrorCode;
  path?: string;
  detail?: string;
};

type PreviewState =
  | { status: 'empty' }
  | { status: 'reading' }
  | InvalidPreviewState
  | { status: 'ready'; preview: AiImportPreview };

type ImportResult =
  | {
      kind: 'success';
      applied: AiImportApplyResult;
      blocks: AiBlockId[];
    }
  | {
      kind: 'error';
      code?: AiErrorCode;
      path?: string;
      detail?: string;
      backupFailed: boolean;
    }
  | null;

const FILE_MIME_TYPES = [
  'application/json',
  'text/markdown',
  'text/plain',
  'application/octet-stream',
];

const sumCounts = (counts: Record<string, number>): number =>
  Object.values(counts).reduce((total, value) => total + value, 0);

const invalidFromError = (error: unknown): InvalidPreviewState => {
  if (isAiImportError(error)) {
    return {
      status: 'invalid',
      messageKey: 'ai.import.invalidBody',
      code: error.code,
      path: error.path,
      detail: error.message,
    };
  }
  return {
    status: 'invalid',
    messageKey: 'ai.import.invalidBody',
    detail: error instanceof Error ? error.message : String(error),
  };
};

type EntityListProps = {
  title: string;
  entities: AiImportPreview['entities']['create'];
  emptyLabel: string;
  mode: 'create' | 'reuse';
};

const EntityList = ({
  title,
  entities,
  emptyLabel,
  mode,
}: EntityListProps) => {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const visible = entities.slice(0, 8);
  const remaining = entities.length - visible.length;

  return (
    <Stack gap='xs'>
      <Row justify='space-between' align='center'>
        <AppText variant='label'>{title}</AppText>
        <Badge label={String(entities.length)} tone='neutral' size='sm' />
      </Row>
      {entities.length === 0 ? (
        <AppText variant='caption' color='muted'>
          {emptyLabel}
        </AppText>
      ) : (
        <Surface variant='outlined' padding='none'>
          {visible.map((entity, index) => (
            <ListItem
              key={`${entity.path}:${entity.ref ?? index}`}
              title={entity.label || t(aiBlockLabelKey(entity.block))}
              subtitle={t(aiBlockLabelKey(entity.block))}
              leading={
                <MaterialIcons
                  name={
                    mode === 'create'
                      ? 'add-circle-outline'
                      : 'check-circle-outline'
                  }
                  size={20}
                  color={mode === 'create' ? colors.primary : colors.success}
                />
              }
              showDivider={index < visible.length - 1 || remaining > 0}
            />
          ))}
          {remaining > 0 ? (
            <ListItem
              title={t('ai.import.moreEntities', { count: remaining })}
              leading={
                <MaterialIcons
                  name='more-horiz'
                  size={20}
                  color={colors.textMuted}
                />
              }
            />
          ) : null}
        </Surface>
      )}
    </Stack>
  );
};

export const AiImportScreen = () => {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const router = useRouter();
  const db = useSQLiteContext();
  const enabled = useFeatures((state) => state.enabled);
  const { preview: previewImport, apply } = useAiImport();
  const { promptToken: currentPromptToken } = useAiPromptContext();
  const { restorePreviousBackup } = useDBExport();

  const availableBlocks = useMemo(() => getAiBlocks(enabled), [enabled]);
  const availableIds = useMemo(
    () => new Set(availableBlocks.map((block) => block.id)),
    [availableBlocks]
  );

  const [text, setText] = useState('');
  const [selectedFileName, setSelectedFileName] = useState<string | null>(
    null
  );
  const [createCatalogs, setCreateCatalogs] = useState(true);
  const [createGroups, setCreateGroups] = useState(true);
  const [state, setState] = useState<PreviewState>({ status: 'empty' });
  const [busy, setBusy] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [restoreVisible, setRestoreVisible] = useState(false);
  const [result, setResult] = useState<ImportResult>(null);

  useEffect(() => {
    const trimmed = text.trim();
    if (!trimmed) {
      setState({ status: 'empty' });
      return;
    }

    if (isSqlDocument(trimmed)) {
      setState({
        status: 'invalid',
        messageKey: 'ai.import.sqlRejected',
      });
      return;
    }

    let cancelled = false;
    setState({ status: 'reading' });
    const timer = setTimeout(() => {
      try {
        const parsed = parseAiEnvelope(trimmed);
        void previewImport(parsed, { createCatalogs, createGroups })
          .then((preview) => {
            if (!cancelled) setState({ status: 'ready', preview });
          })
          .catch((error: unknown) => {
            if (cancelled) return;
            setState(invalidFromError(error));
          });
      } catch (error) {
        if (!cancelled) setState(invalidFromError(error));
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [createCatalogs, createGroups, previewImport, text]);

  const preview = state.status === 'ready' ? state.preview : null;
  const totalEntities = preview
    ? sumCounts(preview.counts.byBlock)
    : 0;
  const createEntities = preview
    ? sumCounts(preview.counts.create)
    : 0;
  const reuseEntities = preview
    ? sumCounts(preview.counts.reuse)
    : 0;
  const warnings = preview
    ? preview.issues.filter((issue) => issue.severity === 'warning')
    : [];
  const errors = preview
    ? preview.issues.filter((issue) => issue.severity !== 'warning')
    : [];
  const hiddenBlocks = preview?.envelope
    ? preview.envelope.blocks.filter((block) => !availableIds.has(block))
    : [];
  const tokenMismatch = Boolean(
    preview?.envelope &&
      currentPromptToken &&
      preview.envelope.promptToken !== currentPromptToken
  );
  const blocks = preview?.envelope?.blocks ?? [];

  const handlePickFile = async () => {
    setFileBusy(true);
    try {
      const picked = await pickTextFile(FILE_MIME_TYPES);
      if (!picked) return;
      setResult(null);
      setText(picked.text);
      setSelectedFileName(picked.name);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      showToast({
        title: t('ai.import.fileErrorTitle'),
        message: __DEV__
          ? `${t('ai.import.invalidBody')}\n${detail}`
          : t('ai.import.invalidBody'),
        type: 'error',
        duration: 6000,
      });
    } finally {
      setFileBusy(false);
    }
  };

  const handlePaste = async () => {
    try {
      const clipboard = await Clipboard.getStringAsync();
      if (!clipboard.trim()) {
        showToast({
          message: t('ai.import.clipboardEmpty'),
          type: 'warning',
        });
        return;
      }
      setResult(null);
      setText(clipboard);
      setSelectedFileName(null);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      showToast({
        message: __DEV__
          ? `${t('ai.import.clipboardError')}\n${detail}`
          : t('ai.import.clipboardError'),
        type: 'error',
      });
    }
  };

  const handleClear = () => {
    setText('');
    setSelectedFileName(null);
    setState({ status: 'empty' });
  };

  const handleApply = async () => {
    if (!preview?.envelope || !preview.canApply) return;
    setBusy(true);
    let backupCreated = false;

    try {
      await createPreImportBackup(db);
      backupCreated = true;
      const applied = await apply(preview.envelope, {
        createCatalogs,
        createGroups,
      });
      setResult({
        kind: 'success',
        applied,
        blocks: preview.envelope.blocks,
      });
      setConfirmVisible(false);
      setText('');
      setSelectedFileName(null);
      showToast({
        title: t('ai.import.applySuccessTitle'),
        message: t('ai.import.applySuccessMessage', {
          count: sumCounts(applied.counts.byBlock),
        }),
        type: 'success',
        duration: 5000,
      });
    } catch (error) {
      const code = isAiImportError(error) ? error.code : undefined;
      const path = isAiImportError(error) ? error.path : undefined;
      const detail = error instanceof Error ? error.message : String(error);
      setResult({
        kind: 'error',
        code,
        path,
        detail,
        backupFailed: !backupCreated,
      });
      setConfirmVisible(false);
      showToast({
        title: t('ai.import.errorResultTitle'),
        message: code
          ? t(`ai.errors.${code}` as TranslationKey)
          : error instanceof Error
            ? error.message
            : String(error),
        type: 'error',
        duration: 7000,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    setRestoreVisible(false);
    setResult(null);
    await restorePreviousBackup();
  };

  const openSection = (block: AiBlockId | undefined) => {
    if (!block) return;
    router.push(AI_BLOCK_ROUTES[block] as never);
  };

  const firstAffectedBlock = result?.kind === 'success'
    ? result.blocks[0]
    : undefined;

  return (
    <Screen scroll edges={['left', 'right']}>
      <Stack gap='lg'>
        <Stack gap='xs'>
          <AppText variant='title'>{t('ai.import.title')}</AppText>
          <AppText color='muted'>{t('ai.import.description')}</AppText>
        </Stack>

        <AiResponsibilityNotice compact />

        <SectionCard
          title={t('ai.import.inputLabel')}
          subtitle={t('ai.import.inputHint')}
          icon={
            <MaterialIcons
              name='content-paste'
              size={20}
              color={colors.primary}
            />
          }
        >
          <Stack gap='sm'>
            <TextField
              value={text}
              onChangeText={(value) => {
                setResult(null);
                setText(value);
                setSelectedFileName(null);
              }}
              placeholder={t('ai.import.inputPlaceholder')}
              multiline
              numberOfLines={8}
              autoCapitalize='none'
              autoCorrect={false}
              inputStyle={{ minHeight: 160 }}
            />
            {selectedFileName ? (
              <AppText variant='caption' color='muted'>
                {t('ai.import.selectedFile', { name: selectedFileName })}
              </AppText>
            ) : null}
            <Row gap='sm'>
              <Button
                label={t('ai.import.pickFile')}
                variant='outline'
                size='sm'
                loading={fileBusy}
                onPress={() => void handlePickFile()}
                style={{ flex: 1 }}
              />
              <Button
                label={t('ai.import.paste')}
                variant='outline'
                size='sm'
                onPress={() => void handlePaste()}
                style={{ flex: 1 }}
              />
            </Row>
            {text.trim() ? (
              <LinkButton
                label={t('ai.import.clear')}
                tone='danger'
                onPress={handleClear}
              />
            ) : null}
          </Stack>
        </SectionCard>

        <SectionCard
          title={t('ai.import.optionsTitle')}
          icon={
            <MaterialIcons
              name='tune'
              size={20}
              color={colors.primary}
            />
          }
        >
          <Stack gap='md'>
            <SwitchField
              label={t('ai.import.createCatalogs')}
              description={t('ai.import.createCatalogsHint')}
              value={createCatalogs}
              onChange={setCreateCatalogs}
            />
            <SwitchField
              label={t('ai.import.createGroups')}
              description={t('ai.import.createGroupsHint')}
              value={createGroups}
              onChange={setCreateGroups}
            />
          </Stack>
        </SectionCard>

        {state.status === 'empty' && !result ? (
          <EmptyState
            title={t('ai.import.emptyTitle')}
            description={t('ai.import.emptyDescription')}
            icon={
              <MaterialIcons
                name='file-open'
                size={28}
                color={colors.textMuted}
              />
            }
          />
        ) : null}

        {state.status === 'reading' ? (
          <LoadingState message={t('ai.import.reading')} />
        ) : null}

        {state.status === 'invalid' ? (
          <Stack gap='sm'>
            <InlineMessage
              variant='error'
              title={t('ai.import.invalidTitle')}
              message={t(state.messageKey)}
            />
            {state.code ? (
              <InlineMessage
                variant='error'
                message={t(`ai.errors.${state.code}` as TranslationKey)}
              />
            ) : null}
            {state.path ? (
              <AppText variant='caption' color='muted'>
                {t('ai.import.issuePath', { path: state.path })}
              </AppText>
            ) : null}
            {__DEV__ && state.detail ? (
              <AppText variant='caption' color='muted'>
                {state.detail}
              </AppText>
            ) : null}
          </Stack>
        ) : null}

        {preview ? (
          <Stack gap='lg'>
            {hiddenBlocks.length > 0 ? (
              <InlineMessage
                variant='warning'
                message={t('ai.import.hiddenBlocks', {
                  blocks: hiddenBlocks
                    .map((block) => t(aiBlockLabelKey(block)))
                    .join(', '),
                })}
              />
            ) : null}

            {tokenMismatch ? (
              <InlineMessage
                variant='warning'
                message={t('ai.import.tokenMismatch')}
              />
            ) : null}

            {errors.length > 0 ? (
              <InlineMessage
                variant='error'
                title={t('ai.import.errorsFound')}
                message={t('ai.import.cannotApply')}
              />
            ) : warnings.length > 0 ? (
              <InlineMessage
                variant='warning'
                title={t('ai.import.warningsFound')}
                message={t('ai.import.validBody')}
              />
            ) : (
              <InlineMessage
                variant='success'
                title={t('ai.import.validTitle')}
                message={t('ai.import.validBody')}
              />
            )}

            <SectionCard
              title={t('ai.import.summaryTitle')}
              action={
                <Badge
                  label={
                    preview.canApply
                      ? t('ai.import.canApply')
                      : t('ai.import.cannotApply')
                  }
                  tone={preview.canApply ? 'success' : 'danger'}
                  size='sm'
                />
              }
              icon={
                <MaterialIcons
                  name='fact-check'
                  size={20}
                  color={colors.primary}
                />
              }
            >
              <Stack gap='md'>
                <Row justify='space-between' align='center'>
                  <AppText variant='label'>
                    {t('ai.import.summaryBlocks', {
                      count: blocks.length,
                    })}
                  </AppText>
                  <AppText variant='label'>
                    {t('ai.import.summaryEntities', {
                      count: totalEntities,
                    })}
                  </AppText>
                </Row>

                <Surface variant='outlined' padding='none'>
                  {blocks.map((block, index) => (
                    <ListItem
                      key={block}
                      title={t(aiBlockLabelKey(block))}
                      trailing={
                        <AppText variant='label'>
                          {preview.counts.byBlock[block] ?? 0}
                        </AppText>
                      }
                      showDivider={index < blocks.length - 1}
                    />
                  ))}
                </Surface>

                <Row gap='sm' wrap>
                  <Badge
                    label={t('ai.import.summaryCreate', {
                      count: createEntities,
                    })}
                    tone='info'
                    size='sm'
                  />
                  <Badge
                    label={t('ai.import.summaryReuse', {
                      count: reuseEntities,
                    })}
                    tone='neutral'
                    size='sm'
                  />
                </Row>

                <EntityList
                  title={t('ai.import.createsTitle')}
                  entities={preview.entities.create}
                  emptyLabel={t('ai.import.none')}
                  mode='create'
                />
                <EntityList
                  title={t('ai.import.reusesTitle')}
                  entities={preview.entities.reuse}
                  emptyLabel={t('ai.import.none')}
                  mode='reuse'
                />
              </Stack>
            </SectionCard>

            {warnings.length > 0 ? (
              <SectionCard
                title={t('ai.import.warningsTitle')}
                icon={
                  <MaterialIcons
                    name='warning-amber'
                    size={20}
                    color={colors.warning}
                  />
                }
              >
                <Surface variant='outlined' padding='none'>
                  {warnings.map((issue, index) => (
                    <ListItem
                      key={`${issue.code}:${issue.path ?? ''}:${index}`}
                      title={t(`ai.errors.${issue.code}` as TranslationKey)}
                      subtitle={
                        issue.path
                          ? t('ai.import.issuePath', {
                              path: issue.path,
                            })
                          : __DEV__
                            ? issue.message
                            : undefined
                      }
                      leading={
                        <MaterialIcons
                          name='warning-amber'
                          size={20}
                          color={colors.warning}
                        />
                      }
                      showDivider={index < warnings.length - 1}
                    />
                  ))}
                </Surface>
              </SectionCard>
            ) : null}

            {errors.length > 0 ? (
              <SectionCard
                title={t('ai.import.issuesTitle')}
                icon={
                  <MaterialIcons
                    name='report-problem'
                    size={20}
                    color={colors.danger}
                  />
                }
              >
                <Surface variant='outlined' padding='none'>
                  {errors.map((issue, index) => (
                    <ListItem
                      key={`${issue.code}:${issue.path ?? ''}:${index}`}
                      title={t(`ai.errors.${issue.code}` as TranslationKey)}
                      subtitle={
                        issue.path
                          ? t('ai.import.issuePath', {
                              path: issue.path,
                            })
                          : __DEV__
                            ? issue.message
                            : undefined
                      }
                      leading={
                        <MaterialIcons
                          name='error-outline'
                          size={20}
                          color={colors.danger}
                        />
                      }
                      showDivider={index < errors.length - 1}
                    />
                  ))}
                </Surface>
              </SectionCard>
            ) : null}

            <Button
              label={t('ai.import.apply')}
              onPress={() => setConfirmVisible(true)}
              disabled={!preview.canApply || busy}
              fullWidth
            />
          </Stack>
        ) : null}

        {result?.kind === 'success' ? (
          <SectionCard
            title={t('ai.import.resultTitle')}
            icon={
              <MaterialIcons
                name='task-alt'
                size={20}
                color={colors.success}
              />
            }
          >
            <Stack gap='md'>
              <InlineMessage
                variant='success'
                title={t('ai.import.applySuccessTitle')}
                message={t('ai.import.applySuccessMessage', {
                  count: sumCounts(result.applied.counts.byBlock),
                })}
              />
              <AppText color='muted'>
                {t('ai.import.resultDescription')}
              </AppText>
              <Row gap='sm'>
                <Button
                  label={t('ai.import.affectedSection')}
                  variant='outline'
                  size='sm'
                  disabled={!firstAffectedBlock}
                  onPress={() => openSection(firstAffectedBlock)}
                  style={{ flex: 1 }}
                />
                <Button
                  label={t('ai.import.restorePrevious')}
                  variant='outline'
                  size='sm'
                  onPress={() => setRestoreVisible(true)}
                  style={{ flex: 1 }}
                />
              </Row>
            </Stack>
          </SectionCard>
        ) : null}

        {result?.kind === 'error' ? (
          <SectionCard
            title={t('ai.import.errorResultTitle')}
            icon={
              <MaterialIcons
                name='error-outline'
                size={20}
                color={colors.danger}
              />
            }
          >
            <Stack gap='sm'>
              <InlineMessage
                variant='error'
                title={
                  result.backupFailed
                    ? t('ai.import.backupError')
                    : t('ai.import.errorResultTitle')
                }
                message={
                  result.backupFailed
                    ? t('ai.import.backupError')
                    : t('ai.import.errorResultBody')
                }
              />
              {result.code ? (
                <AppText>
                  {t(`ai.errors.${result.code}` as TranslationKey)}
                </AppText>
              ) : null}
              {result.path ? (
                <AppText variant='caption' color='muted'>
                  {t('ai.import.issuePath', { path: result.path })}
                </AppText>
              ) : null}
              {__DEV__ && result.detail ? (
                <AppText variant='caption' color='muted'>
                  {result.detail}
                </AppText>
              ) : null}
            </Stack>
          </SectionCard>
        ) : null}
      </Stack>

      <ConfirmDialog
        visible={confirmVisible && Boolean(preview)}
        title={t('ai.import.confirmTitle')}
        message={t('ai.import.confirmMessage')}
        confirmLabel={t('ai.import.confirmApply')}
        cancelLabel={t('cancel')}
        loading={busy}
        onCancel={() => setConfirmVisible(false)}
        onConfirm={() => void handleApply()}
      >
        <Stack gap='sm'>
          {preview ? (
            <AppText variant='label'>
              {t('ai.import.confirmSummary', {
                entities: totalEntities,
                blocks: blocks.length,
              })}
            </AppText>
          ) : null}
          <InlineMessage
            variant='warning'
            message={t('ai.import.backupNotice')}
          />
          <InlineMessage
            variant='info'
            message={t('ai.import.atomicNotice')}
          />
        </Stack>
      </ConfirmDialog>

      <ConfirmDialog
        visible={restoreVisible}
        title={t('ai.import.restoreConfirmTitle')}
        message={t('ai.import.restoreConfirmMessage')}
        confirmLabel={t('ai.import.restorePrevious')}
        cancelLabel={t('cancel')}
        tone='danger'
        onCancel={() => setRestoreVisible(false)}
        onConfirm={() => void handleRestore()}
      />
    </Screen>
  );
};
