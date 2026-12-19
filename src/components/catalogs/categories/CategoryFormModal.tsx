import React, { useEffect, useState } from 'react';

import { useCategories } from '@/src/db';
import {
  deleteCategoryImage,
  saveCategoryImage,
} from '@/src/db/categoryIcons';
import { mapDatabaseError } from '@/src/db/errors';
import type { Category } from '@/src/interfaces/schema';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useDataStore } from '@/src/stores';
import { Button } from '@/src/ui/actions/Button';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { TextField } from '@/src/ui/forms/TextField';
import { Modal } from '@/src/ui/overlays/Modal';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

import { CategoryIcon, type CategoryIconSource } from './CategoryIcon';
import {
  CategoryIconPicker,
  categoryIconDraftFromCategory,
  emojiLength,
  type CategoryIconDraft,
} from './CategoryIconPicker';

export type CategoryFormModalProps = {
  visible: boolean;
  category?: Category | null;
  onClose: () => void;
};

/**
 * Create/edit category modal: name, live preview and the icon picker. The
 * image is copied only on confirm, then the row is saved and the previous file
 * removed; a failed save deletes the newly copied file.
 */
export const CategoryFormModal = ({
  visible,
  category,
  onClose,
}: CategoryFormModalProps) => {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const repository = useCategories();
  const setCategories = useDataStore((state) => state.setCategories);

  const [name, setName] = useState('');
  const [draft, setDraft] = useState<CategoryIconDraft>(() =>
    categoryIconDraftFromCategory(null, colors.primary)
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(category?.category_name ?? '');
    setDraft(categoryIconDraftFromCategory(category, colors.primary));
    setError(null);
    setSaving(false);
  }, [visible, category, colors.primary]);

  const preview: CategoryIconSource = {
    category_name: name,
    icon_kind: draft.kind,
    icon_value:
      draft.kind === 'preset'
        ? draft.preset
        : draft.kind === 'emoji'
          ? draft.emoji
          : draft.kind === 'image'
            ? draft.existingImage
            : null,
    icon_color:
      draft.kind === 'preset' || draft.kind === 'emoji' ? draft.color : null,
  };

  const save = async () => {
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t('categories.error.emptyFields'));
      return;
    }
    if (draft.kind === 'preset' && !draft.preset) {
      setError(t('categories.presetRequired'));
      return;
    }
    if (
      draft.kind === 'emoji' &&
      (!draft.emoji.trim() || emojiLength(draft.emoji) > 4)
    ) {
      setError(t('categories.emojiInvalid'));
      return;
    }
    if (
      draft.kind === 'image' &&
      !draft.pendingImage &&
      !draft.existingImage
    ) {
      setError(t('categories.imageRequired'));
      return;
    }

    setSaving(true);
    let newImage: string | null = null;

    if (draft.kind === 'image' && draft.pendingImage) {
      try {
        newImage = await saveCategoryImage(draft.pendingImage);
      } catch (cause) {
        if (__DEV__) console.warn('[categories] icon image save failed', cause);
        setError(t('categories.imageSaveError'));
        setSaving(false);
        return;
      }
    }

    const iconValue =
      draft.kind === 'preset'
        ? draft.preset
        : draft.kind === 'emoji'
          ? draft.emoji
          : draft.kind === 'image'
            ? newImage ?? draft.existingImage
            : null;

    const payload = {
      category_name: trimmed,
      icon_kind: draft.kind,
      icon_value: iconValue,
      icon_color:
        draft.kind === 'preset' || draft.kind === 'emoji'
          ? draft.color
          : null,
    };

    try {
      if (typeof category?.id === 'number') {
        await repository.updateCategory(category.id, payload);
      } else {
        await repository.addCategory(payload);
      }
    } catch (cause) {
      // The row was not saved: discard the freshly copied image.
      if (newImage) {
        try {
          deleteCategoryImage(newImage);
        } catch (cleanupError) {
          if (__DEV__) console.warn('[categories] icon cleanup failed', cleanupError);
        }
      }
      if (__DEV__) console.warn('[categories] save failed', cause);
      const mapped = mapDatabaseError(cause, t('toast.error'));
      setError(t(`dbErrors.${mapped.code}` as never));
      setSaving(false);
      return;
    }

    if (draft.existingImage && draft.existingImage !== iconValue) {
      try {
        deleteCategoryImage(draft.existingImage);
      } catch (cause) {
        // The sweep on the catalog open removes leftovers.
        if (__DEV__) console.warn('[categories] old icon image delete failed', cause);
      }
    }

    try {
      const rows = await repository.fetchCategories();
      setCategories(rows);
    } catch (cause) {
      // The row is already saved; a stale store is fixed on the next open.
      if (__DEV__) console.warn('[categories] refresh after save failed', cause);
    }
    showToast({
      message: category ? t('toast.edited') : t('toast.added'),
      type: 'success',
    });
    setSaving(false);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={category ? t('edit.category') : t('add.category')}
      closeLabel={t('cancel')}
      scrollable
      footer={
        <Row gap='sm' style={{ flex: 1 }}>
          <Button
            label={t('cancel')}
            variant='outline'
            onPress={onClose}
            style={{ flex: 1 }}
          />
          <Button
            label={t('confirm')}
            onPress={save}
            loading={saving}
            style={{ flex: 1 }}
          />
        </Row>
      }
    >
      <Stack gap='md'>
        <TextField
          label={t('categories.categoryName')}
          required
          placeholder={t('categories.categoryName')}
          value={name}
          onChangeText={setName}
          maxLength={120}
        />

        <Row gap='md' align='center'>
          <CategoryIcon
            category={preview}
            size='lg'
            imageUri={draft.pendingImage ?? undefined}
          />
          <Stack gap='xxs' style={{ flex: 1 }}>
            <AppText variant='caption' color='muted'>
              {t('categories.preview')}
            </AppText>
            <AppText variant='subtitle' numberOfLines={1}>
              {name.trim() || t('categories.previewEmpty')}
            </AppText>
          </Stack>
        </Row>

        <CategoryIconPicker value={draft} onChange={setDraft} />

        {error ? <InlineMessage variant='error' message={error} /> : null}
      </Stack>
    </Modal>
  );
};
