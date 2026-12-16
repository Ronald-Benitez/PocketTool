import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import type { SavingMovementView } from '@/src/db/repositories/savings';
import { movementKindKey } from '@/src/components/savings/movementKind';
import { canEditSavingMovementDate } from '@/src/domain/savings/editing';
import { useFormatDate } from '@/src/hooks/useFormatDate';
import { useLanguage } from '@/src/lang/LanguageContext';
import { formatMoneyWithSymbol } from '@/src/utils';
import { Button } from '@/src/ui/actions/Button';
import { LinkButton } from '@/src/ui/actions/LinkButton';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { DateField } from '@/src/ui/forms/DateField';
import { Modal } from '@/src/ui/overlays/Modal';
import { AppText } from '@/src/ui/primitives/AppText';
import { Divider } from '@/src/ui/primitives/Divider';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

type Props = {
  visible: boolean;
  movement: SavingMovementView | null;
  personName?: string | null;
  onClose: () => void;
  onUpdateInitialDate?: (date: number) => Promise<void>;
};

const kindIcon = (kind: string) => {
  if (kind === 'withdrawal') return 'arrow-downward';
  if (kind === 'interest') return 'percent';
  if (kind === 'adjustment') return 'tune';
  return 'arrow-upward';
};

const DetailRow = ({ label, value }: { label: string; value: string }) => (
  <Row justify='space-between' align='flex-start' gap='md'>
    <AppText color='muted'>{label}</AppText>
    <AppText style={styles.value}>{value}</AppText>
  </Row>
);

export const SavingMovementDetails = ({
  visible,
  movement,
  personName,
  onClose,
  onUpdateInitialDate,
}: Props) => {
  const { t } = useLanguage();
  const { formatDate, formatDateTime } = useFormatDate();
  const { colors } = useTheme();
  const [editingDate, setEditingDate] = useState(false);
  const [dateValue, setDateValue] = useState<number>(
    movement?.change_date ?? 0
  );
  const [savingDate, setSavingDate] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);

  useEffect(() => {
    setEditingDate(false);
    setDateValue(movement?.change_date ?? 0);
    setDateError(null);
  }, [movement?.id, movement?.change_date]);

  if (!movement) return null;

  const saveDate = async () => {
    if (!onUpdateInitialDate) return;
    setSavingDate(true);
    setDateError(null);
    try {
      await onUpdateInitialDate(dateValue);
      setEditingDate(false);
    } catch {
      setDateError(t('savings.movement.dateError'));
    } finally {
      setSavingDate(false);
    }
  };

  const canEditDate =
    canEditSavingMovementDate(movement.kind) &&
    typeof onUpdateInitialDate === 'function';

  const period =
    movement.period_year > 0 && movement.period_month > 0
      ? formatDate(
          new Date(movement.period_year, movement.period_month - 1, 1),
          { month: 'long', year: 'numeric' }
        )
      : formatDate(movement.change_date);

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={t('savings.movement.detailsTitle')}
      closeLabel={t('close')}
      scrollable
      footer={
        <Button label={t('close')} variant='outline' onPress={onClose} />
      }
    >
      <Stack gap='md'>
        <Surface variant='muted' padding='md'>
          <Row justify='space-between' align='center' gap='sm'>
            <Row gap='sm' align='center' style={{ flex: 1 }}>
              <MaterialIcons
                name={kindIcon(movement.kind)}
                size={20}
                color={
                  movement.kind === 'withdrawal'
                    ? colors.expense
                    : colors.income
                }
              />
              <AppText weight='600' style={{ flex: 1 }}>
                {t(movementKindKey(movement.kind) as never)}
              </AppText>
            </Row>
            <AppText weight='600'>
              {formatMoneyWithSymbol(movement.amount_cents)}
            </AppText>
          </Row>
        </Surface>

        <AppText variant='caption' color='muted'>
          {t('savings.movement.detailsHint')}
        </AppText>

        <Stack gap='sm'>
          {canEditDate && editingDate ? (
            <DateField
              label={t('savings.movement.date')}
              value={dateValue}
              onChange={setDateValue}
              closeLabel={t('close')}
            />
          ) : (
            <DetailRow
              label={t('savings.movement.date')}
              value={formatDate(movement.change_date)}
            />
          )}
          {canEditDate && !editingDate ? (
            <LinkButton
              label={t('savings.movement.editDate')}
              onPress={() => {
                setDateValue(movement.change_date);
                setDateError(null);
                setEditingDate(true);
              }}
            />
          ) : null}
          {canEditDate ? (
            <AppText variant='caption' color='muted'>
              {t('savings.movement.initialDateHint')}
            </AppText>
          ) : null}
          {canEditDate && editingDate ? (
            <Row gap='sm'>
              <Button
                label={t('cancel')}
                variant='outline'
                onPress={() => setEditingDate(false)}
                style={{ flex: 1 }}
              />
              <Button
                label={t('save')}
                onPress={saveDate}
                loading={savingDate}
                style={{ flex: 1 }}
              />
            </Row>
          ) : null}
          {dateError ? (
            <InlineMessage variant='error' message={dateError} />
          ) : null}
          <DetailRow
            label={t('savings.movement.person')}
            value={personName || t('savings.movement.own')}
          />
          <DetailRow label={t('savings.movement.period')} value={period} />
          <DetailRow
            label={t('savings.movement.balanceBefore')}
            value={formatMoneyWithSymbol(movement.previous_amount)}
          />
          <DetailRow
            label={t('savings.movement.balanceAfter')}
            value={formatMoneyWithSymbol(movement.new_amount)}
          />
        </Stack>

        <Divider />

        <Stack gap='sm'>
          <AppText weight='600'>{t('savings.movement.note')}</AppText>
          <AppText color={movement.note ? 'default' : 'muted'}>
            {movement.note?.trim() || t('savings.movement.noNote')}
          </AppText>
        </Stack>

        <Divider />

        <Stack gap='sm'>
          <AppText weight='600'>{t('savings.movement.linkedRecord')}</AppText>
          {movement.record ? (
            <Stack gap='sm'>
              <DetailRow
                label={t('savings.movement.recordDate')}
                value={formatDate(movement.record.date)}
              />
              <DetailRow
                label={t('savings.movement.recordAmount')}
                value={formatMoneyWithSymbol(movement.record.amount)}
              />
              <DetailRow
                label={t('savings.records.recordType')}
                value={movement.record.recordTypeName ?? '-'}
              />
              <DetailRow
                label={t('savings.records.category')}
                value={movement.record.categoryName ?? '-'}
              />
              <DetailRow
                label={t('savings.records.paymentMethod')}
                value={movement.record.paymentMethodName ?? '-'}
              />
              <AppText variant='caption' color='muted'>
                {movement.record.name}
              </AppText>
            </Stack>
          ) : (
            <AppText color='muted'>{t('savings.movement.noRecord')}</AppText>
          )}
        </Stack>

        <View style={[styles.timestamps, { borderTopColor: colors.border }]}>
          <AppText variant='caption' color='muted'>
            {t('savings.movement.createdAt')}:{' '}
            {formatDateTime(movement.created_at)}
          </AppText>
          <AppText variant='caption' color='muted'>
            {t('savings.movement.updatedAt')}:{' '}
            {formatDateTime(movement.updated_at)}
          </AppText>
        </View>
      </Stack>
    </Modal>
  );
};

const styles = StyleSheet.create({
  value: {
    flex: 1,
    textAlign: 'right',
  },
  timestamps: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 4,
  },
});
