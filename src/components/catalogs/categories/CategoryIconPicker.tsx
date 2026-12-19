import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';

import {
  ChoiceOption,
  ChoiceRow,
} from '@/src/components/common/ChoiceRow';
import { categoryImageExists, categoryImagePath } from '@/src/db/categoryIcons';
import {
  CATEGORY_ICON_GROUPS,
  type CategoryIconKind,
} from '@/src/domain/categories/icons';
import {
  useLanguage,
  type TranslationKey,
} from '@/src/lang/LanguageContext';
import { Button } from '@/src/ui/actions/Button';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { ColorField } from '@/src/ui/forms/ColorField';
import { TextField } from '@/src/ui/forms/TextField';
import { AppText } from '@/src/ui/primitives/AppText';
import { Stack } from '@/src/ui/primitives/Stack';
import { withAlpha } from '@/src/ui/theme/color';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { spacing } from '@/src/ui/theme/tokens';

import { isMaterialIconName } from './CategoryIcon';

/** Max image size accepted for a category icon, in bytes (1 MB). */
export const CATEGORY_ICON_MAX_BYTES = 1024 * 1024;

/** Editable icon state while the category modal is open. */
export type CategoryIconDraft = {
  kind: CategoryIconKind;
  preset: string | null;
  emoji: string;
  color: string;
  existingImage: string | null;
  pendingImage: string | null;
};

export const categoryIconDraftFromCategory = (
  category:
    | {
        icon_kind?: string | null;
        icon_value?: string | null;
        icon_color?: string | null;
      }
    | null
    | undefined,
  defaultColor: string
): CategoryIconDraft => {
  const kind = (category?.icon_kind as CategoryIconKind) ?? 'none';
  return {
    kind,
    preset: kind === 'preset' ? category?.icon_value ?? null : null,
    emoji: kind === 'emoji' ? category?.icon_value ?? '' : '',
    color: category?.icon_color ?? defaultColor,
    existingImage: kind === 'image' ? category?.icon_value ?? null : null,
    pendingImage: null,
  };
};

/** Code points, matching the validation rule of the emoji icon. */
export const emojiLength = (value: string): number => Array.from(value).length;

const firstPreset =
  CATEGORY_ICON_GROUPS[0]?.icons.find(isMaterialIconName) ?? null;

const assetSize = (asset: ImagePicker.ImagePickerAsset): number | null => {
  if (typeof asset.fileSize === 'number') return asset.fileSize;
  try {
    return new File(asset.uri).size ?? null;
  } catch {
    return null;
  }
};

export type CategoryIconPickerProps = {
  value: CategoryIconDraft;
  onChange: (value: CategoryIconDraft) => void;
};

/**
 * Icon source selector for the category form: none, preset grid, emoji field
 * or own image, plus the optional color for preset/emoji.
 */
export const CategoryIconPicker = ({ value, onChange }: CategoryIconPickerProps) => {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const [imageError, setImageError] = useState<string | null>(null);

  const update = (patch: Partial<CategoryIconDraft>) =>
    onChange({ ...value, ...patch });

  const kindOptions: ChoiceOption<CategoryIconKind>[] = [
    { value: 'none', label: t('categories.iconKinds.none') },
    { value: 'preset', label: t('categories.iconKinds.preset') },
    { value: 'emoji', label: t('categories.iconKinds.emoji') },
    { value: 'image', label: t('categories.iconKinds.image') },
  ];

  const changeKind = (kind: CategoryIconKind) => {
    setImageError(null);
    update({
      kind,
      preset: kind === 'preset' ? value.preset ?? firstPreset : value.preset,
    });
  };

  const acceptAsset = (asset: ImagePicker.ImagePickerAsset) => {
    const size = assetSize(asset);
    if (size != null && size > CATEGORY_ICON_MAX_BYTES) {
      setImageError(t('categories.imageTooLarge'));
      return;
    }
    setImageError(null);
    update({ kind: 'image', pendingImage: asset.uri });
  };

  const pickFromGallery = async () => {
    setImageError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setImageError(t('categories.imagePermission'));
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });
      if (!result.canceled && result.assets?.[0]) acceptAsset(result.assets[0]);
    } catch (cause) {
      if (__DEV__) console.warn('[categories] gallery pick failed', cause);
      setImageError(t('categories.imagePermission'));
    }
  };

  const takePhoto = async () => {
    setImageError(null);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setImageError(t('categories.imagePermission'));
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });
      if (!result.canceled && result.assets?.[0]) acceptAsset(result.assets[0]);
    } catch (cause) {
      if (__DEV__) console.warn('[categories] camera pick failed', cause);
      setImageError(t('categories.imagePermission'));
    }
  };

  const imageUri = value.pendingImage ?? (
    value.existingImage ? categoryImagePath(value.existingImage) : null
  );
  const imageMissing =
    Boolean(value.existingImage) &&
    !value.pendingImage &&
    !categoryImageExists(value.existingImage as string);
  const showColor = value.kind === 'preset' || value.kind === 'emoji';

  return (
    <Stack gap='md'>
      <Stack gap='xs'>
        <AppText variant='label'>{t('categories.iconKind')}</AppText>
        <ChoiceRow options={kindOptions} value={value.kind} onChange={changeKind} />
      </Stack>

      {value.kind === 'preset' ? (
        <Stack gap='sm'>
          {CATEGORY_ICON_GROUPS.map((group) => {
            const icons = group.icons.filter(isMaterialIconName);
            if (!icons.length) return null;
            return (
              <Stack key={group.key} gap='xs'>
                <AppText variant='caption' color='muted'>
                  {t(`categories.iconGroups.${group.key}` as TranslationKey)}
                </AppText>
                <View style={styles.grid}>
                  {icons.map((icon) => {
                    const selected = value.preset === icon;
                    return (
                      <Pressable
                        key={icon}
                        onPress={() => update({ preset: icon })}
                        accessibilityRole='button'
                        accessibilityLabel={icon}
                        accessibilityState={{ selected }}
                        style={[
                          styles.presetCell,
                          {
                            backgroundColor: selected
                              ? withAlpha(value.color, 0.15)
                              : colors.surfaceMuted,
                            borderColor: selected ? value.color : 'transparent',
                          },
                        ]}
                      >
                        <MaterialIcons
                          name={icon}
                          size={22}
                          color={selected ? value.color : colors.textMuted}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </Stack>
            );
          })}
        </Stack>
      ) : null}

      {value.kind === 'emoji' ? (
        <TextField
          label={t('categories.iconKinds.emoji')}
          value={value.emoji}
          onChangeText={(emoji) => update({ emoji })}
          hint={`${emojiLength(value.emoji)}/4 · ${t('categories.emojiHint')}`}
          autoCapitalize='none'
          autoCorrect={false}
          maxLength={32}
        />
      ) : null}

      {value.kind === 'image' ? (
        <Stack gap='sm'>
          <View style={styles.imageRow}>
            <View
              style={[
                styles.imagePreview,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceMuted,
                },
              ]}
            >
              {imageUri && !imageMissing ? (
                <Image
                  source={{ uri: imageUri }}
                  resizeMode='cover'
                  style={styles.image}
                />
              ) : (
                <MaterialIcons name='image' size={28} color={colors.textMuted} />
              )}
            </View>
            <Stack gap='xs' style={styles.imageActions}>
              <Button
                size='sm'
                variant='outline'
                label={t('categories.pickImage')}
                leftIcon={
                  <MaterialIcons
                    name='photo-library'
                    size={16}
                    color={colors.primary}
                  />
                }
                onPress={pickFromGallery}
              />
              <Button
                size='sm'
                variant='outline'
                label={t('categories.takePhoto')}
                leftIcon={
                  <MaterialIcons
                    name='photo-camera'
                    size={16}
                    color={colors.primary}
                  />
                }
                onPress={takePhoto}
              />
              {value.pendingImage || value.existingImage ? (
                <Button
                  size='sm'
                  variant='ghost'
                  label={t('categories.removeIcon')}
                  leftIcon={
                    <MaterialIcons
                      name='delete-outline'
                      size={16}
                      color={colors.danger}
                    />
                  }
                  textStyle={{ color: colors.danger }}
                  onPress={() => {
                    setImageError(null);
                    update({ pendingImage: null, existingImage: null });
                  }}
                />
              ) : null}
            </Stack>
          </View>
          <AppText variant='caption' color='muted'>
            {t('categories.imageHint')}
          </AppText>
          {imageMissing ? (
            <InlineMessage variant='warning' message={t('categories.imageMissing')} />
          ) : null}
          {imageError ? (
            <InlineMessage variant='error' message={imageError} />
          ) : null}
        </Stack>
      ) : null}

      {showColor ? (
        <ColorField
          label={t('categories.iconColor')}
          value={value.color}
          onChange={(color) => update({ color })}
        />
      ) : null}
    </Stack>
  );
};

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  presetCell: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  imagePreview: {
    width: 96,
    height: 96,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageActions: {
    flex: 1,
  },
});
