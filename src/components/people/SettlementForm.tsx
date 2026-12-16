import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { usePersonSettlementsRepository } from '@/src/db';
import { mapDatabaseError } from '@/src/db/errors';
import type { Person } from '@/src/interfaces/schema';
import { useLanguage } from '@/src/lang/LanguageContext';
import useRecordsStore from '@/src/stores/RecordsStore';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { Button } from '@/src/ui/actions/Button';
import { DateField } from '@/src/ui/forms/DateField';
import { MoneyField } from '@/src/ui/forms/MoneyField';
import { SelectField } from '@/src/ui/forms/SelectField';
import { TextField } from '@/src/ui/forms/TextField';
import { Modal } from '@/src/ui/overlays/Modal';
import { AppText } from '@/src/ui/primitives/AppText';
import { Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';

type SettlementDirection = 'i_paid_them' | 'they_paid_me';

type SettlementFormProps = {
  visible: boolean;
  person: Person | null;
  balanceCents: number;
  onClose: () => void;
  onSaved: () => void;
};

export const SettlementForm = ({
  visible,
  person,
  balanceCents,
  onClose,
  onSaved,
}: SettlementFormProps) => {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { group } = useRecordsStore();
  const settlementsRepository = usePersonSettlementsRepository();
  const [direction, setDirection] =
    useState<SettlementDirection>('they_paid_me');
  const [amountCents, setAmountCents] = useState(0);
  const [date, setDate] = useState(() => Date.now());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDirection(balanceCents < 0 ? 'i_paid_them' : 'they_paid_me');
    setAmountCents(Math.abs(balanceCents));
    setDate(Date.now());
    setNotes('');
  }, [visible, person?.id, balanceCents]);

  const save = async () => {
    if (!person?.id || amountCents <= 0) {
      showToast({ message: t('toast.empty'), type: 'warning' });
      return;
    }
    setSaving(true);
    try {
      await settlementsRepository.add({
        person_id: person.id,
        group_id: group?.id ?? null,
        date,
        amount_cents: amountCents,
        direction,
        notes: notes.trim() || null,
      });
      showToast({ message: t('shared.settlementSaved'), type: 'success' });
      onSaved();
      onClose();
    } catch (error) {
      if (__DEV__) console.warn('[people] settlement save failed', error);
      const rawMessage = error instanceof Error ? error.message : '';
      if (rawMessage === 'SHARED_PERSON_NOT_FOUND') {
        showToast({ message: t('shared.personRequired'), type: 'error' });
        return;
      }
      const mapped = mapDatabaseError(error, t('toast.error'));
      showToast({
        message: t(`dbErrors.${mapped.code}` as never),
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={`${t('shared.registerPayment')}${person ? ` · ${person.name}` : ''}`}
      closeLabel={t('cancel')}
      scrollable
      footer={
        <View style={styles.footer}>
          <Button
            label={t('cancel')}
            variant='outline'
            onPress={onClose}
            style={styles.footerButton}
          />
          <Button
            label={t('confirm')}
            onPress={save}
            loading={saving}
            style={styles.footerButton}
          />
        </View>
      }
    >
      <Stack gap='md'>
        <AppText variant='caption' color='muted'>
          {t('shared.settlementPartialHint')}
        </AppText>
        <SelectField<SettlementDirection>
          label={t('shared.registerPayment')}
          value={direction}
          options={[
            { label: t('shared.theyPaidMe'), value: 'they_paid_me' },
            { label: t('shared.iPaidThem'), value: 'i_paid_them' },
          ]}
          onChange={setDirection}
        />
        <MoneyField
          label={t('shared.settlementAmount')}
          required
          value={amountCents}
          onChangeCents={setAmountCents}
        />
        <DateField
          label={t('shared.settlementDate')}
          value={date}
          onChange={setDate}
        />
        <Surface variant='muted' padding='md'>
          <AppText variant='caption' color='muted'>
            {t('shared.settlementGroup')}
          </AppText>
          <AppText variant='body'>
            {group?.group_name ?? t('shared.noGroup')}
          </AppText>
        </Surface>
        <TextField
          label={t('shared.settlementNotes')}
          value={notes}
          onChangeText={setNotes}
          multiline
          numberOfLines={2}
          maxLength={240}
        />
      </Stack>
    </Modal>
  );
};

const styles = StyleSheet.create({
  footer: { flex: 1, flexDirection: 'row', gap: 8 },
  footerButton: { flex: 1 },
});
