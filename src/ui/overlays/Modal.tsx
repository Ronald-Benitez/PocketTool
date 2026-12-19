import React, { useCallback, useContext, useEffect, useRef } from 'react';
import {
  findNodeHandle,
  Keyboard,
  KeyboardAvoidingView,
  Modal as RNModal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  UIManager,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useTheme } from '../theme/ThemeProvider';
import { radii, shadows, spacing } from '../theme/tokens';
import { AppText } from '../primitives/AppText';
import { IconButton } from '../actions/IconButton';
import { ModalBodyContext } from './ModalBodyContext';

export type ModalPlacement = 'center' | 'bottom';

export type ModalProps = {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
  footer?: React.ReactNode;
  placement?: ModalPlacement;
  dismissOnBackdrop?: boolean;
  showCloseButton?: boolean;
  scrollable?: boolean;
  maxWidth?: number;
  contentStyle?: StyleProp<ViewStyle>;
  closeLabel?: string;
};

export const Modal = ({
  visible,
  onClose,
  children,
  title,
  footer,
  placement = 'center',
  dismissOnBackdrop = true,
  showCloseButton = true,
  scrollable = false,
  maxWidth = 460,
  contentStyle,
  closeLabel = 'Close',
}: ModalProps) => {
  const { colors } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const insets = useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };
  const isBottom = placement === 'bottom';
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const bottomMaxHeight = Math.max(
    280,
    windowHeight - insets.top - insets.bottom - spacing.xxl
  );

  const pendingFocusRef = useRef<number | null>(null);
  const scrollOffsetRef = useRef(0);

  const scrollToFocusedInput = useCallback(() => {
    const nodeHandle = pendingFocusRef.current;
    const scroll = scrollRef.current;
    if (nodeHandle == null || !scroll) return;

    UIManager.measureInWindow(nodeHandle, (_x, y, _width, height) => {
      const scrollHandle = findNodeHandle(scroll);
      if (scrollHandle == null) return;

      UIManager.measureInWindow(scrollHandle, (_sx, sy, _sw, sh) => {
        const visibleBottom = sy + sh - 96;
        const overflow = y + height - visibleBottom;
        if (overflow <= 0) return;
        scroll.scrollTo({
          y: Math.max(0, scrollOffsetRef.current + overflow),
          animated: true,
        });
      });
    });
  }, []);

  const scrollToInput = useCallback(
    (nodeHandle: number) => {
      pendingFocusRef.current = nodeHandle;
      // Layout and keyboard animation settle at different times on Android.
      setTimeout(scrollToFocusedInput, 50);
      setTimeout(scrollToFocusedInput, 300);
    },
    [scrollToFocusedInput]
  );

  useEffect(() => {
    if (!visible) {
      pendingFocusRef.current = null;
      return;
    }

    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      setTimeout(scrollToFocusedInput, 0);
    });

    return () => subscription.remove();
  }, [visible, scrollToFocusedInput]);

  const bodyContent = scrollable ? (
    <ScrollView
      ref={scrollRef}
      keyboardShouldPersistTaps='handled'
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      nestedScrollEnabled
      directionalLockEnabled
      onScroll={(event) => {
        scrollOffsetRef.current = event.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={16}
      style={styles.body}
      contentContainerStyle={[styles.bodyContent, styles.bodyContentGrow, contentStyle]}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.bodyContent, contentStyle]}>{children}</View>
  );

  const body = (
    <ModalBodyContext.Provider value={scrollToInput}>
      {bodyContent}
    </ModalBodyContext.Provider>
  );

  return (
    <RNModal
      visible={visible}
      onRequestClose={onClose}
      transparent
      animationType={isBottom ? 'slide' : 'fade'}
      statusBarTranslucent
    >
      {/* Native Modals render in a separate window on Android; gestures
          (SwipeAction) only work if the modal content has its own root view. */}
      <GestureHandlerRootView style={styles.root}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboard}
        >
          <View
            style={[
              styles.backdrop,
              {
                backgroundColor: colors.overlay,
                justifyContent: isBottom ? 'flex-end' : 'center',
                paddingBottom: isBottom
                  ? Math.max(spacing.md, insets.bottom)
                  : spacing.md,
              },
            ]}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={dismissOnBackdrop ? onClose : undefined}
              accessibilityRole='button'
              accessibilityLabel={closeLabel}
            />
            <View
              accessibilityViewIsModal
              onAccessibilityEscape={onClose}
              style={[
                styles.card,
                shadows.floating,
                {
                  backgroundColor: colors.surface,
                  shadowColor: colors.shadow,
                  borderTopLeftRadius: isBottom ? radii.xl : radii.lg,
                  borderTopRightRadius: isBottom ? radii.xl : radii.lg,
                  borderBottomLeftRadius: isBottom ? 0 : radii.lg,
                  borderBottomRightRadius: isBottom ? 0 : radii.lg,
                  maxWidth: isBottom ? undefined : maxWidth,
                  width: isBottom ? '100%' : '92%',
                  maxHeight: isBottom ? bottomMaxHeight : '85%',
                },
              ]}
            >
              {isBottom ? (
                <View style={[styles.handle, { backgroundColor: colors.border }]} />
              ) : null}

              {title || showCloseButton ? (
                <View style={[styles.header, { borderBottomColor: colors.border }]}>
                  <AppText variant='subtitle' style={styles.headerTitle} numberOfLines={2}>
                    {title ?? ''}
                  </AppText>
                  {showCloseButton ? (
                    <IconButton
                      label={closeLabel}
                      size='sm'
                      variant='ghost'
                      icon={<MaterialIcons name='close' size={22} color={colors.textMuted} />}
                      onPress={onClose}
                    />
                  ) : null}
                </View>
              ) : null}

              {body}

              {footer ? (
                <View style={[styles.footer, { borderTopColor: colors.border }]}>{footer}</View>
              ) : null}
            </View>
          </View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </RNModal>
  );
};

export const BottomSheet = (props: Omit<ModalProps, 'placement'>) => (
  <Modal {...props} placement='bottom' />
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  keyboard: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    padding: spacing.md,
  },
  card: {
    alignSelf: 'center',
    overflow: 'hidden',
    borderRadius: radii.lg,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radii.pill,
    alignSelf: 'center',
    marginTop: spacing.sm,
  },
  header: {
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerTitle: {
    flex: 1,
  },
  bodyContent: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  bodyContentGrow: {
    flexGrow: 1,
  },
  body: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
  },
  footer: {
    borderTopWidth: 1,
    padding: spacing.md,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-end',
  },
});
