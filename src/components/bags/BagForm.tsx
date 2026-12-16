import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';

import { useBagsRepository } from '@/src/db';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { Button } from '@/src/ui/actions/Button';
import { FormErrorSummary } from '@/src/ui/forms/FormErrorSummary';
import { TextField } from '@/src/ui/forms/TextField';
import { Stack } from '@/src/ui/primitives/Stack';
import { Modal } from '@/src/ui/overlays/Modal';

export type BagFormProps = {
  visible: boolean;
  mode: 'create' | 'edit';
  bagId?: number | null;
  initialName?: string;
  onClose: () => void;
  onSaved: (id: number) => void;
};

export const BagForm = ({
  visible,
  mode,
  bagId,
  initialName,
  onClose,
  onSaved,
}: BagFormProps) => {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { addBag, editBag } = useBagsRepository();
  const [name, setName] = useState('');
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(initialName ?? '');
    setError(false);
    setSaving(false);
  }, [visible, initialName]);

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(true);
      return;
    }
    setSaving(true);
    try {
      if (mode === 'edit' && bagId != null) {
        await editBag(bagId, { bag_name: trimmed });
        showToast({ message: t('bags.toast.bagEdited'), type: 'success' });
        onSaved(bagId);
      } else {
        const id = await addBag({ bag_name: trimmed });
        showToast({ message: t('bags.toast.bagAdded'), type: 'success' });
        onSaved(id);
      }
      onClose();
    } catch {
      showToast({ message: t('bags.toast.error'), type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={mode === 'edit' ? t('bags.edit') : t('bags.add')}
      closeLabel={t('cancel')}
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
            onPress={handleSave}
            loading={saving}
            style={styles.footerButton}
          />
        </View>
      }
    >
      <Stack gap='md'>
        <FormErrorSummary errors={error ? [t('bags.name')] : []} />
        <TextField
          label={t('bags.name')}
          required
          value={name}
          onChangeText={(value) => {
            setName(value);
            if (error) setError(false);
          }}
          placeholder={t('bags.namePlaceholder')}
          error={error ? t('required') : undefined}
          autoFocus
        />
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
});
