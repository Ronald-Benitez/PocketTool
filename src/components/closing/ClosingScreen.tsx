import React, { useCallback, useState } from 'react';import { Pressable, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';

import {
  deadlineFromPeriodEnd,
  isClosingEditable,
} from '@/src/domain/closing/period';
import { groupPeriodFromRow } from '@/src/domain/groups/period';
import type { ClosingStatus } from '@/src/domain/closing/types';
import { ClosingEditor } from '@/src/components/closing/ClosingEditor';
import { useClosings } from '@/src/hooks/useClosings';
import { useConfigs } from '@/src/hooks/useConfigs';
import { useGroupRefresh } from '@/src/hooks/useGroupRefresh';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useFormatDate } from '@/src/hooks/useFormatDate';
import useRecordsStore from '@/src/stores/RecordsStore';
import type { GroupClosingView } from '@/src/interfaces/schema';
import { formatMoneyWithSymbol } from '@/src/utils';
import { Button } from '@/src/ui/actions/Button';
import { IconButton } from '@/src/ui/actions/IconButton';
import { LinkButton } from '@/src/ui/actions/LinkButton';
import { Badge } from '@/src/ui/data-display/Badge';
import { FinanceValue } from '@/src/ui/data-display/FinanceValue';
import { MoneySourceProvider } from '@/src/ui/money';
import { EmptyState } from '@/src/ui/feedback/EmptyState';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { LoadingState } from '@/src/ui/feedback/LoadingState';
import { ConfirmDialog } from '@/src/ui/overlays/Dialog';
import { AppText } from '@/src/ui/primitives/AppText';
import { Divider } from '@/src/ui/primitives/Divider';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { SectionCard } from '@/src/ui/data-display/SectionCard';
import { Surface } from '@/src/ui/primitives/Surface';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

export const ClosingScreen = () => {
  const { t } = useLanguage();
  const { formatDate } = useFormatDate();
  const { colors } = useTheme();
  const { group } = useRecordsStore();
  const { configs } = useConfigs();
  const { refreshGroupData } = useGroupRefresh();
  const {
    closings,
    loading,
    fetchClosing,
    createClosing,
    updateClosing,
    deleteClosing,
    duplicateClosing,
  } = useClosings();
  const [editing, setEditing] = useState<
    | { mode: 'new' }
    | { mode: 'edit'; closing: GroupClosingView }
    | null
  >(null);
  const [loadingClosing, setLoadingClosing] = useState(false);
  const [toDelete, setToDelete] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const groupId = group?.id;

  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      if (!groupId) return;
      refreshGroupData(groupId).catch((cause) => {
        if (__DEV__) console.warn('[closing] group refresh failed', cause);
      });
    }, [groupId, refreshGroupData])
  );

  const groupPeriod = group ? groupPeriodFromRow(group) : null;
  const defaultPeriod = groupPeriod
    ? {
        start: groupPeriod.start,
        end: groupPeriod.end,
        editableUntil: deadlineFromPeriodEnd(
          groupPeriod.end,
          configs.closingGraceDays
        ),
      }
    : null;
  const defaultExpired = defaultPeriod
    ? !isClosingEditable(defaultPeriod.editableUntil)
    : false;
  const periodNotFinished =
    groupPeriod != null && now > 0 && now < groupPeriod.end;
  const canCreate =
    Boolean(group) &&
    (configs.closingAllowPeriodOverride || !defaultExpired);

  const openNew = () => {
    if (!group?.id) return;
    setEditing({ mode: 'new' });
  };

  const openExisting = async (id: number) => {
    setLoadingClosing(true);
    try {
      const closing = await fetchClosing(id);
      if (closing) setEditing({ mode: 'edit', closing });
    } finally {
      setLoadingClosing(false);
    }
  };

  const handleDelete = async () => {
    const id = toDelete;
    setToDelete(null);
    if (id == null) return;
    await deleteClosing(id, group?.id);
  };

  if (!group?.id) {
    return (
      <Stack gap='lg'>
        <EmptyState title={t('closing.noGroup')} />
      </Stack>
    );
  }

  if (editing) {
    return (
      <Stack gap='md'>
        <ClosingEditor
          group={group}
          closing={editing.mode === 'edit' ? editing.closing : null}
          onClose={() => setEditing(null)}
          onSaved={() => setEditing(null)}
          onCreate={createClosing}
          onUpdate={updateClosing}
        />
      </Stack>
    );
  }

  return (
    <Stack gap='xl'>
      <InlineMessage variant='info' message={t('closing.notice')} />

      <SectionCard
        title={t('closing.history')}
        subtitle={group.group_name}
        action={
          <LinkButton
            label={t('closing.new')}
            onPress={openNew}
            disabled={!canCreate}
          />
        }
      >

      {!canCreate ? (
        <InlineMessage variant='warning' message={t('closing.period.expired')} />
      ) : defaultExpired ? (
        <InlineMessage
          variant='info'
          message={t('closing.period.defaultExpiredHint')}
        />
      ) : periodNotFinished ? (
        <InlineMessage
          variant='info'
          message={t('closing.period.beforeEnd')}
        />
      ) : null}

      {loadingClosing ? <LoadingState /> : null}

      {loading ? (
        <LoadingState />
      ) : closings.length === 0 ? (
        <EmptyState
          title={t('closing.empty')}
          description={t('closing.emptyHint')}
          action={
            <Button
              label={t('closing.new')}
              onPress={openNew}
              disabled={!canCreate}
            />
          }
        />
      ) : (
        <Stack gap='sm'>
          {closings.map((closing) => {
            const editable = isClosingEditable(closing.editable_until);
            const status = closing.status as ClosingStatus;
            const period = `${formatDate(
              closing.period_start
            )} – ${formatDate(closing.period_end)}`;
            const result = closing.result_cents;
            return (
              <MoneySourceProvider
                key={closing.id}
                source={{
                  kind: 'closing',
                  id: closing.id ?? null,
                  name: closing.close_name,
                  date: closing.close_date,
                  scope: 'closing',
                }}
              >
              <Surface variant='outlined' padding='md'>
                <Stack gap='sm'>
                  <Pressable onPress={() => openExisting(closing.id as number)}>
                    <Row justify='space-between' align='center' gap='sm'>
                      <View style={{ flex: 1 }}>
                        <Row gap='xs' align='center'>
                          <AppText variant='subtitle' numberOfLines={1}>
                            {closing.close_name}
                          </AppText>
                          <Badge
                            label={t(
                              status === 'final'
                                ? 'closing.status.final'
                                : editable
                                  ? 'closing.status.draft'
                                  : 'closing.status.expired'
                            )}
                            tone={
                              status === 'final'
                                ? 'success'
                                : editable
                                  ? 'primary'
                                  : 'warning'
                            }
                            size='sm'
                          />
                        </Row>
                        <AppText variant='caption' color='muted'>
                          {period}
                        </AppText>
                        <AppText variant='caption' color='muted'>
                          {t('closing.period.editableUntil')}:{' '}
                          {formatDate(closing.editable_until)}
                        </AppText>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <AppText variant='caption' color='muted'>
                          {result < 0
                            ? t('closing.summary.shortfall')
                            : result > 0
                              ? t('closing.summary.surplus')
                              : t('closing.summary.balanced')}
                        </AppText>
                        <FinanceValue
                          cents={Math.abs(result)}
                          size='md'
                          color={result < 0 ? colors.expense : colors.income}
                        />
                      </View>
                    </Row>
                  </Pressable>

                  <Divider />
                  <Row justify='space-between' align='center'>
                    <AppText variant='caption' color='muted'>
                      {t('closing.summary.remaining')}:{' '}
                      {formatMoneyWithSymbol(Math.abs(closing.remaining_cents))}
                    </AppText>
                    <Row gap='xs'>
                      <IconButton
                        label={t('closing.actions.view')}
                        variant='surface'
                        icon={
                          <MaterialIcons
                            name='visibility'
                            size={18}
                            color={colors.text}
                          />
                        }
                        onPress={() => openExisting(closing.id as number)}
                      />
                      {editable ? (
                        <IconButton
                          label={t('closing.actions.duplicate')}
                          variant='surface'
                          icon={
                            <MaterialIcons
                              name='content-copy'
                              size={18}
                              color={colors.text}
                            />
                          }
                          onPress={() =>
                            duplicateClosing(closing.id as number, group.id)
                          }
                        />
                      ) : null}
                      {editable ? (
                        <IconButton
                          label={t('closing.actions.delete')}
                          variant='surface'
                          icon={
                            <MaterialIcons
                              name='delete-outline'
                              size={18}
                              color={colors.expense}
                            />
                          }
                          onPress={() => setToDelete(closing.id as number)}
                        />
                      ) : null}
                    </Row>
                  </Row>
                </Stack>
              </Surface>
              </MoneySourceProvider>
            );
          })}
        </Stack>
      )}

      </SectionCard>

      <ConfirmDialog
        visible={toDelete != null}
        title={t('closing.actions.delete')}
        message={t('closing.confirm.delete')}
        confirmLabel={t('closing.actions.delete')}
        cancelLabel={t('closing.actions.cancel')}
        tone='danger'
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </Stack>
  );
};

