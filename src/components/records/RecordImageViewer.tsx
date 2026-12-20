import { useEffect, useState } from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';

import { useLanguage } from '@/src/lang/LanguageContext';
import { AppText, IconButton, Modal } from '@/src/ui';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { radii, spacing } from '@/src/ui/theme/tokens';

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;

const clamp = (value: number, min: number, max: number): number => {
  'worklet';
  return Math.min(Math.max(value, min), max);
};

export type RecordImageViewerProps = {
  visible: boolean;
  uris: readonly string[];
  index: number;
  onClose: () => void;
  onRemove?: () => void;
};

/**
 * Full-screen image viewer with pinch zoom (1x-4x), double tap and pan on both
 * axes. Pan is bounded to the scaled image so it never flies off-screen, and
 * every value resets when the image changes or the viewer closes.
 */
export const RecordImageViewer = ({
  visible,
  uris,
  index,
  onClose,
  onRemove,
}: RecordImageViewerProps) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const window = useWindowDimensions();

  const uri = uris[index] ?? uris[0] ?? null;

  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const [stage, setStage] = useState({ width: 0, height: 0 });

  const scale = useSharedValue(1);
  const startScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const stageW = useSharedValue(0);
  const stageH = useSharedValue(0);
  const imageW = useSharedValue(0);
  const imageH = useSharedValue(0);

  useEffect(() => {
    setNatural(null);
    if (!uri) return;
    Image.getSize(
      uri,
      (width, height) => setNatural({ width, height }),
      () => setNatural(null)
    );
  }, [uri]);

  // Displayed (contain-fitted) image size, shared with the gesture worklets.
  useEffect(() => {
    if (!natural || stage.width === 0 || stage.height === 0) {
      imageW.value = stage.width;
      imageH.value = stage.height;
      return;
    }
    const fit = Math.min(
      stage.width / natural.width,
      stage.height / natural.height
    );
    imageW.value = natural.width * fit;
    imageH.value = natural.height * fit;
  }, [natural, stage, imageW, imageH]);

  useEffect(() => {
    scale.value = 1;
    startScale.value = 1;
    translateX.value = 0;
    translateY.value = 0;
    startX.value = 0;
    startY.value = 0;
  }, [uri, visible, scale, startScale, translateX, translateY, startX, startY]);

  const pinch = Gesture.Pinch()
    .onStart(() => {
      startScale.value = scale.value;
    })
    .onUpdate((event) => {
      scale.value = clamp(startScale.value * event.scale, MIN_SCALE, MAX_SCALE);
    })
    .onEnd(() => {
      if (scale.value <= MIN_SCALE + 0.02) {
        scale.value = withTiming(MIN_SCALE);
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        startScale.value = MIN_SCALE;
      } else {
        startScale.value = scale.value;
      }
    });

  const pan = Gesture.Pan()
    .averageTouches(true)
    .onStart(() => {
      startX.value = translateX.value;
      startY.value = translateY.value;
    })
    .onUpdate((event) => {
      const maxX = Math.max(0, (imageW.value * scale.value - stageW.value) / 2);
      const maxY = Math.max(0, (imageH.value * scale.value - stageH.value) / 2);
      translateX.value = clamp(startX.value + event.translationX, -maxX, maxX);
      translateY.value = clamp(startY.value + event.translationY, -maxY, maxY);
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((_event, success) => {
      if (!success) return;
      if (scale.value > MIN_SCALE + 0.2) {
        scale.value = withTiming(MIN_SCALE);
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        startScale.value = MIN_SCALE;
      } else {
        scale.value = withTiming(DOUBLE_TAP_SCALE);
        startScale.value = DOUBLE_TAP_SCALE;
      }
    });

  const gesture = Gesture.Race(
    doubleTap,
    Gesture.Simultaneous(pinch, pan)
  );

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      showCloseButton={false}
      dismissOnBackdrop={false}
      maxWidth={560}
    >
      <View style={styles.header}>
        <AppText variant='caption' color='muted'>
          {index + 1} / {uris.length}
        </AppText>
        <View style={styles.headerActions}>
          {onRemove ? (
            <IconButton
              label={t('records.images.remove')}
              size='sm'
              icon={<MaterialIcons name='delete-outline' size={22} color={colors.danger} />}
              onPress={onRemove}
            />
          ) : null}
          <IconButton
            label={t('records.images.close')}
            size='sm'
            icon={<MaterialIcons name='close' size={22} color={colors.textMuted} />}
            onPress={onClose}
          />
        </View>
      </View>

      <GestureDetector gesture={gesture}>
        <View
          style={[
            styles.stage,
            {
              height: Math.min(window.height * 0.55, 520),
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
            },
          ]}
          onLayout={(event) => {
            const { width, height } = event.nativeEvent.layout;
            setStage({ width, height });
            stageW.value = width;
            stageH.value = height;
          }}
        >
          <Animated.View style={[StyleSheet.absoluteFill, imageStyle]}>
            {uri ? (
              <Image
                source={{ uri }}
                style={styles.image}
                resizeMode='contain'
                accessibilityLabel={t('records.images.preview')}
              />
            ) : null}
          </Animated.View>
        </View>
      </GestureDetector>

      <AppText variant='caption' color='muted' align='center' style={styles.hint}>
        {t('records.images.gestureHint')}
      </AppText>
    </Modal>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stage: {
    width: '100%',
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  hint: {
    paddingTop: spacing.sm,
  },
});
