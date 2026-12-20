import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { MaterialIcons } from '@expo/vector-icons';

import { MAX_RECORD_IMAGES } from '@/src/domain/records/images';
import type { RecordImageItem } from '@/src/hooks/useRecordImageAttachments';
import { useLanguage } from '@/src/lang/LanguageContext';
import { AppText, BottomSheet, Dialog } from '@/src/ui';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { radii, spacing } from '@/src/ui/theme/tokens';

import { RecordImageViewer } from './RecordImageViewer';

export type RecordImagesFieldProps = {
  items: RecordImageItem[];
  maxReached: boolean;
  error?: string | null;
  onAdd?: (uris: readonly string[]) => void;
  onRemove?: (key: string) => void;
  /** Detail mode: thumbnails and viewer only, without adding or removing. */
  readOnly?: boolean;
};

const THUMB = 64;
const GAP = spacing.sm;

/**
 * Shared images section for every form that captures a record: thumbnails,
 * add sheet (camera or gallery with crop) and the zoomable viewer.
 */
export const RecordImagesField = ({
  items,
  maxReached,
  error,
  onAdd,
  onRemove,
  readOnly = false,
}: RecordImagesFieldProps) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const [sheetVisible, setSheetVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [pendingRemoveKey, setPendingRemoveKey] = useState<string | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);

  /**
   * Drafts are removed immediately; images already saved ask first so a
   * mis-tap while editing never loses a stored photo.
   */
  const requestRemove = (key: string) => {
    if (!onRemove) return;
    const item = items.find((candidate) => candidate.key === key);
    if (item?.existing) {
      setPendingRemoveKey(key);
      return;
    }
    onRemove(key);
  };

  const pickFromGallery = async () => {
    setPickError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setPickError(t('records.images.permission'));
        return;
      }
      // Cropping is mutually exclusive with multiple selection, so images are
      // added one at a time and can be repeated up to the limit.
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 1,
        exif: false,
      });
      if (!result.canceled) {
        setSheetVisible(false);
        onAdd?.(result.assets.map((asset) => asset.uri));
      }
    } catch (cause) {
      if (__DEV__) console.warn('[record-images] gallery pick failed', cause);
      setPickError(t('records.images.permission'));
    }
  };

  const takePhoto = async () => {
    setPickError(null);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setPickError(t('records.images.permission'));
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 1,
        exif: false,
      });
      if (!result.canceled && result.assets[0]) {
        setSheetVisible(false);
        onAdd?.([result.assets[0].uri]);
      }
    } catch (cause) {
      if (__DEV__) console.warn('[record-images] camera pick failed', cause);
      setPickError(t('records.images.permission'));
    }
  };

  const openSheet = () => {
    setPickError(null);
    setSheetVisible(true);
  };

  const option = (glyph: keyof typeof MaterialIcons.glyphMap, label: string, onPress: () => void) => (
    <Pressable
      onPress={onPress}
      accessibilityRole='button'
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.option,
        {
          borderColor: colors.border,
          backgroundColor: pressed ? colors.surfaceMuted : colors.surface,
        },
      ]}
    >
      <MaterialIcons name={glyph} size={24} color={colors.primary} />
      <AppText style={styles.optionLabel}>{label}</AppText>
      <MaterialIcons name='chevron-right' size={24} color={colors.textMuted} />
    </Pressable>
  );

  return (
    <View style={styles.section}>
      <View style={styles.labelRow}>
        <AppText variant='caption' weight='600' color='muted'>
          {t('records.images.title')}
        </AppText>
        <AppText variant='caption' color='disabled'>
          {items.length} / {MAX_RECORD_IMAGES}
        </AppText>
      </View>

      {items.length === 0 ? (
        readOnly ? null : (
          <Pressable
            onPress={openSheet}
            accessibilityRole='button'
            accessibilityLabel={t('records.images.add')}
            style={({ pressed }) => [
              styles.emptyRow,
              {
                borderColor: colors.border,
                backgroundColor: pressed ? colors.surfaceMuted : colors.surfaceElevated,
              },
            ]}
          >
            <MaterialIcons name='add-photo-alternate' size={20} color={colors.primary} />
            <AppText variant='caption' weight='600' color='muted'>
              {t('records.images.add')}
            </AppText>
          </Pressable>
        )
      ) : (
        <View style={styles.grid}>
          {items.map((item, index) => (
            <Pressable
              key={item.key}
              onPress={() => setViewerIndex(index)}
              accessibilityRole='button'
              accessibilityLabel={t('records.images.preview')}
            >
              <Image
                source={{ uri: item.uri }}
                style={[styles.thumb, { backgroundColor: colors.surfaceMuted }]}
              />
              {readOnly ? null : (
                <Pressable
                  onPress={() => requestRemove(item.key)}
                  hitSlop={8}
                  accessibilityRole='button'
                  accessibilityLabel={t('records.images.remove')}
                  style={[styles.removeBadge, { backgroundColor: colors.danger }]}
                >
                  <MaterialIcons name='close' size={12} color={colors.onDanger} />
                </Pressable>
              )}
            </Pressable>
          ))}
          {!readOnly && !maxReached ? (
            <Pressable
              onPress={openSheet}
              accessibilityRole='button'
              accessibilityLabel={t('records.images.add')}
              style={({ pressed }) => [
                styles.addTile,
                {
                  borderColor: colors.primary,
                  backgroundColor: pressed ? colors.surfaceMuted : 'transparent',
                },
              ]}
            >
              <MaterialIcons name='add-a-photo' size={24} color={colors.primary} />
            </Pressable>
          ) : null}
        </View>
      )}

      {error || pickError ? (
        <AppText variant='caption' color='danger'>
          {pickError ?? error}
        </AppText>
      ) : null}

      {readOnly ? null : (
        <BottomSheet
          visible={sheetVisible}
          onClose={() => setSheetVisible(false)}
          title={t('records.images.addTitle')}
        >
          <View style={styles.options}>
            {option('photo-camera', t('records.images.takePhoto'), takePhoto)}
            {option('photo-library', t('records.images.chooseGallery'), pickFromGallery)}
          </View>
        </BottomSheet>
      )}

      <RecordImageViewer
        visible={viewerIndex != null}
        uris={items.map((item) => item.uri)}
        index={viewerIndex ?? 0}
        onClose={() => setViewerIndex(null)}
        onRemove={
          !readOnly && viewerIndex != null
            ? () => {
                const item = items[viewerIndex];
                setViewerIndex(null);
                if (item) requestRemove(item.key);
              }
            : undefined
        }
      />

      <Dialog
        visible={!readOnly && pendingRemoveKey != null}
        title={t('records.images.removeTitle')}
        message={t('records.images.removeMessage')}
        confirmLabel={t('records.images.remove')}
        cancelLabel={t('cancel')}
        tone='danger'
        onConfirm={() => {
          const key = pendingRemoveKey;
          setPendingRemoveKey(null);
          if (key) onRemove?.(key);
        }}
        onCancel={() => setPendingRemoveKey(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    gap: spacing.xs,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emptyRow: {
    minHeight: 52,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: radii.md,
  },
  removeBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTile: {
    width: THUMB,
    height: THUMB,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  options: {
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  option: {
    minHeight: 52,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  optionLabel: {
    flex: 1,
  },
});
