import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useBagsRepository } from '@/src/db';
import type { BagItem } from '@/src/interfaces/schema';
import { useLanguage } from '@/src/lang/LanguageContext';
import { Button } from '@/src/ui/actions/Button';
import { FormErrorSummary } from '@/src/ui/forms/FormErrorSummary';
import { MoneyField } from '@/src/ui/forms/MoneyField';
import { TextField } from '@/src/ui/forms/TextField';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Modal } from '@/src/ui/overlays/Modal';
import { useToast } from '@/src/ui/feedback/ToastProvider';

export type BagItemFormProps = {
  visible: boolean;
  bagId: number;
  item?: BagItem | null;
  onClose: () => void;
  onSaved: () => void;
};

export const BagItemForm = ({
  visible,
  bagId,
  item,
  onClose,
  onSaved,
}: BagItemFormProps) => {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { addItem, editItem } = useBagsRepository();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [amountCents, setAmountCents] = useState(0);
  const [direction, setDirection] = useState<'add' | 'subtract'>('add');
  const [missingName, setMissingName] = useState(false);
  const [missingAmount, setMissingAmount] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(item?.item_name ?? '');
    setDescription(item?.description ?? '');
    setAmountCents(Math.abs(item?.amount_cents ?? 0));
    setDirection(item?.direction === 'subtract' ? 'subtract' : 'add');
    setMissingName(false);
    setMissingAmount(false);
    setSaving(false);
  }, [visible, item]);

  const save = async () => {
    const cleanName = name.trim();
    const nextMissingName = !cleanName;
    const nextMissingAmount = amountCents <= 0;
    setMissingName(nextMissingName);
    setMissingAmount(nextMissingAmount);
    if (nextMissingName || nextMissingAmount) return;

    setSaving(true);
    try {
      const payload = {
        bag_id: bagId,
        item_name: cleanName,
        description: description.trim() ? description.trim() : null,
        amount_cents: amountCents,
        direction,
      };
      if (item?.id != null) {
        await editItem(item.id, payload);
        showToast({ message: t('bags.toast.valueEdited'), type: 'success' });
      } else {
        await addItem({ ...payload, source_kind: 'manual' });
        showToast({ message: t('bags.toast.valueAdded'), type: 'success' });
      }
      onSaved();
      onClose();
    } catch {
      showToast({ message: t('bags.toast.error'), type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const errors = [
    ...(missingName ? [t('bags.valueName')] : []),
    ...(missingAmount ? [t('bags.amount')] : []),
  ];

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={item ? t('bags.editValue') : t('bags.addValue')}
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
            label={t('save')}
            onPress={save}
            loading={saving}
            style={styles.footerButton}
          />
        </View>
      }
    >
      <Stack gap='md'>
        <FormErrorSummary errors={errors} />
        <TextField
          label={t('bags.valueName')}
          required
          value={name}
          onChangeText={(value) => {
            setName(value);
            if (missingName) setMissingName(false);
          }}
          placeholder={t('bags.valueNamePlaceholder')}
          error={missingName ? t('required') : undefined}
        />
        <TextField
          label={t('bags.description')}
          value={description}
          onChangeText={setDescription}
          placeholder={t('bags.descriptionPlaceholder')}
          multiline
          inputStyle={styles.descriptionInput}
        />
        <MoneyField
          label={t('bags.amount')}
          required
          value={amountCents}
          onChangeCents={(value) => {
            setAmountCents(Math.abs(value));
            if (missingAmount) setMissingAmount(false);
          }}
          error={missingAmount ? t('required') : undefined}
        />
        <Stack gap='xs'>
          <AppText variant='caption' color='muted'>
            {t('bags.operation')}
          </AppText>
          <Row gap='sm'>
            <Button
              label={t('bags.addOp')}
              variant={direction === 'add' ? 'primary' : 'outline'}
              onPress={() => setDirection('add')}
              style={styles.directionButton}
            />
            <Button
              label={t('bags.subtractOp')}
              variant={direction === 'subtract' ? 'primary' : 'outline'}
              onPress={() => setDirection('subtract')}
              style={styles.directionButton}
            />
          </Row>
        </Stack>
      </Stack>
    </Modal>
  );
};

const styles = StyleSheet.create({
  footer: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
  footerButton: {
    flex: 1,
  },
  directionButton: {
    flex: 1,
  },
  descriptionInput: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
});
