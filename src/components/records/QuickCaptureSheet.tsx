import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import AddItem, { type RecordInitialValues } from './add-record';
import { CaptureChip } from './CaptureChip';
import { mapDatabaseError } from '@/src/db/errors';
import {
  usePaymentMethods,
  useRecords,
  useTableRepository,
} from '@/src/db';
import { useFeature } from '@/src/features';
import { useConfigs } from '@/src/hooks/useConfigs';
import useDate from '@/src/hooks/useDate';
import { useRecordDefaults } from '@/src/hooks/useRecordDefaults';
import { useLanguage } from '@/src/lang/LanguageContext';
import { monthKey } from '@/src/lang/keys';
import type { TranslationKey } from '@/src/lang/messages';
import type {
  Category,
  Insertable,
  PaymentMethodView,
  RecordEntry,
  RecordType,
} from '@/src/interfaces/schema';
import useRecordsStore from '@/src/stores/RecordsStore';
import { Button } from '@/src/ui/actions/Button';
import { IconButton } from '@/src/ui/actions/IconButton';
import { Badge } from '@/src/ui/data-display/Badge';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { DateField } from '@/src/ui/forms/DateField';
import { MoneyField } from '@/src/ui/forms/MoneyField';
import { TextField } from '@/src/ui/forms/TextField';
import { Modal } from '@/src/ui/overlays/Modal';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { radii, spacing } from '@/src/ui/theme/tokens';
import { formatMoney, formatMoneyWithSymbol, trimTrailingZeros } from '@/src/utils';
import { refreshWidgets } from '@/src/widgets/sync';
import { buildQuickRecordPayload } from '@/src/domain/records/capture/buildRecord';
import {
  parseQuickRecord,
  suggestTypeForPaymentMethod,
} from '@/src/domain/records/capture/parseQuickRecord';
import type {
  QuickRecordCatalogs,
  QuickRecordEffect,
  QuickRecordHistoryEntry,
} from '@/src/domain/records/capture/types';
import { validateQuickRecord } from '@/src/domain/records/capture/validate';
import {
  speechErrorKey,
  type SpeechErrorKey,
} from '@/src/voice/locale';
import { useSpeechRecognition } from '@/src/voice/useSpeechRecognition';

export type QuickCaptureSheetProps = {
  open: boolean;
  onClose?: () => void;
  onSaved?: () => void;
};

type Edits = {
  amountCents?: number;
  name?: string;
  recordTypeId?: number | null;
  categoryId?: number;
  paymentMethodId?: number;
  date?: number;
};

type EditorField = 'amount' | 'type' | 'category' | 'payment' | 'date' | null;

const KNOWN_SAVE_ERRORS: Record<string, TranslationKey> = {
  SAVING_INSUFFICIENT_FUNDS: 'savings.movement.insufficient',
  CREDIT_CARD_SAVING_CONFLICT: 'savings.records.creditCardConflict',
  RECORD_SHARES_MISMATCH: 'shared.invalidTotal',
  SHARED_PAYER_NOT_PARTICIPANT: 'shared.invalidTotal',
  SHARED_PERSON_NOT_FOUND: 'shared.personRequired',
};

const errorCode = (error: SpeechErrorKey) => speechErrorKey(error);

export const QuickCaptureSheet = ({
  open,
  onClose,
  onSaved,
}: QuickCaptureSheetProps) => {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const dateH = useDate();
  const { showToast } = useToast();
  const group = useRecordsStore((state) => state.group);
  const { setRecords, setPaidCredits } = useRecordsStore();
  const { fetchRecords, saveRecord, fetchPaidCreditsByGroup } = useRecords();
  const { fetchPaymentMethods } = usePaymentMethods();
  const recordTypesRepository = useTableRepository('RecordTypes');
  const categoriesRepository = useTableRepository('Categories');
  const recordsRepository = useTableRepository('Records');
  const {
    configs: { paymentCreditType },
  } = useConfigs();
  const voiceEnabled = useFeature('voiceInput');
  const smartDefaults = useFeature('smartDefaults');
  const rememberDefaults = useRecordDefaults((state) => state.remember);

  const [visible, setVisible] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [text, setText] = useState('');
  const [edits, setEdits] = useState<Edits>({});
  const [editing, setEditing] = useState<EditorField>(null);
  const [saving, setSaving] = useState(false);
  const [catalogsLoaded, setCatalogsLoaded] = useState(false);
  const [catalogTypes, setCatalogTypes] = useState<RecordType[]>([]);
  const [catalogCategories, setCatalogCategories] = useState<Category[]>([]);
  const [catalogMethods, setCatalogMethods] = useState<PaymentMethodView[]>([]);
  const [historyEntries, setHistoryEntries] = useState<
    QuickRecordHistoryEntry[]
  >([]);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [handoffValues, setHandoffValues] = useState<
    RecordInitialValues | undefined
  >(undefined);
  const baseTextRef = useRef('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [types, categories, methods] = await Promise.all([
          recordTypesRepository.fetchAll(),
          categoriesRepository.fetchAll(),
          fetchPaymentMethods(),
        ]);
        if (!active) return;
        setCatalogTypes((types ?? []) as RecordType[]);
        setCatalogCategories((categories ?? []) as Category[]);
        setCatalogMethods((methods ?? []) as PaymentMethodView[]);
        setCatalogsLoaded(true);
      } catch (cause) {
        if (!active) return;
        if (__DEV__) console.warn('[quick-capture] catalogs load failed', cause);
        const mapped = mapDatabaseError(cause, t('toast.error'));
        showToast({
          message: t(`dbErrors.${mapped.code}` as TranslationKey),
          type: 'error',
        });
        setCatalogsLoaded(true);
      }
    };
    void load();
    return () => {
      active = false;
    };
    // Catalogs are loaded once when the sheet mounts, like AddItem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const catalogs = useMemo<QuickRecordCatalogs>(
    () => ({
      recordTypes: catalogTypes.flatMap((type) => {
        if (typeof type.id !== 'number') return [];
        const effect: QuickRecordEffect =
          type.effect === '+' || type.effect === '=' ? type.effect : '-';
        return [{ id: type.id, name: type.type_name, effect }];
      }),
      categories: catalogCategories.flatMap((category) =>
        typeof category.id === 'number'
          ? [{ id: category.id, name: category.category_name }]
          : []
      ),
      paymentMethods: catalogMethods.flatMap((method) =>
        typeof method.id === 'number'
          ? [
              {
                id: method.id,
                name: method.method_name,
                paymentTypeName:
                  method.payment_type_name ??
                  method.PaymentTypes?.payment_type_name ??
                  null,
                isCreditCard: Boolean(method.is_credit_card),
              },
            ]
          : []
      ),
    }),
    [catalogCategories, catalogMethods, catalogTypes]
  );

  const contextualStrings = useMemo(
    () => [
      ...catalogCategories.map((category) => category.category_name),
      ...catalogMethods.map((method) => method.method_name),
      ...catalogTypes.map((type) => type.type_name),
    ],
    [catalogCategories, catalogMethods, catalogTypes]
  );

  const handleTranscript = useCallback((transcript: string) => {
    setEdits({});
    setText(`${baseTextRef.current}${transcript}`);
  }, []);

  const voice = useSpeechRecognition({
    language,
    contextualStrings,
    onTranscript: handleTranscript,
  });
  const { clearError: clearVoiceError, abort: abortVoice } = voice;

  // Reload habit history on every open so records saved moments ago (from this
  // sheet or any other form) are part of the suggestions.
  useEffect(() => {
    if (!open) return;
    let active = true;
    recordsRepository
      .fetchAll()
      .then((pastRecords) => {
        if (!active) return;
        setHistoryEntries(
          ((pastRecords ?? []) as RecordEntry[])
            .filter(
              (row) =>
                row.amount > 0 &&
                row.paid_credit_id == null &&
                row.saving_id == null &&
                typeof row.record_name === 'string' &&
                row.record_name.trim().length > 0
            )
            .sort((left, right) => (right.date ?? 0) - (left.date ?? 0))
            .slice(0, 1500)
            .map((row) => ({
              name: row.record_name,
              amountCents: row.amount,
              recordTypeId: row.record_type_id ?? null,
              categoryId: row.category_id ?? null,
              paymentMethodId: row.payment_method_id ?? null,
              date: row.date,
            }))
        );
      })
      .catch(() => {
        // Habits are optional: text parsing still works without history.
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) {
      setVisible(false);
      return;
    }
    setVisible(true);
    setNow(Date.now());
    setText('');
    setEdits({});
    setEditing(null);
    setSaving(false);
    baseTextRef.current = '';
    clearVoiceError();
  }, [clearVoiceError, open]);

  const parsed = useMemo(
    () =>
      parseQuickRecord({
        text,
        now,
        catalogs,
        paymentCreditTypeId: paymentCreditType ?? null,
        history: historyEntries,
      }),
    [catalogs, historyEntries, now, paymentCreditType, text]
  );

  const review = useMemo(
    () => ({
      amountCents: edits.amountCents ?? parsed.amountCents ?? 0,
      name: edits.name ?? parsed.name,
      recordTypeId:
        edits.recordTypeId !== undefined
          ? edits.recordTypeId
          : parsed.recordTypeId,
      categoryId:
        edits.categoryId !== undefined ? edits.categoryId : parsed.categoryId,
      paymentMethodId:
        edits.paymentMethodId !== undefined
          ? edits.paymentMethodId
          : parsed.paymentMethodId,
      date: edits.date ?? parsed.date,
    }),
    [edits, parsed]
  );

  const isCreditPayment = parsed.warnings.some(
    (warning) => warning.code === 'creditPayment'
  );
  const effectiveName =
    review.name.trim() ||
    (isCreditPayment ? t('records.capture.creditPaymentName') : '');

  const validation = useMemo(
    () =>
      validateQuickRecord(
        {
          recordTypeId: review.recordTypeId,
          categoryId: review.categoryId,
          paymentMethodId: review.paymentMethodId,
          amountCents: review.amountCents,
          date: review.date,
          name: effectiveName,
          warnings: parsed.warnings,
        },
        {
          hasGroup: Boolean(group?.id),
          paymentCreditTypeId: paymentCreditType ?? null,
        }
      ),
    [
      effectiveName,
      group?.id,
      parsed.warnings,
      paymentCreditType,
      review.amountCents,
      review.categoryId,
      review.date,
      review.paymentMethodId,
      review.recordTypeId,
    ]
  );

  const close = useCallback(() => {
    abortVoice();
    setVisible(false);
    setText('');
    setEdits({});
    setEditing(null);
    onClose?.();
  }, [abortVoice, onClose]);

  const handleTextChange = useCallback(
    (value: string) => {
      setText(value);
      setEdits({});
      clearVoiceError();
    },
    [clearVoiceError]
  );

  const updateEdit = useCallback(
    <K extends keyof Edits>(key: K, value: Edits[K]) => {
      setEdits((previous) => ({ ...previous, [key]: value }));
    },
    []
  );

  const handleVoicePress = useCallback(async () => {
    if (voice.listening) {
      voice.stop();
      return;
    }
    if (!voiceEnabled || !voice.available) return;
    baseTextRef.current = text.trim().length > 0 ? `${text.trim()} ` : '';
    await voice.start();
  }, [text, voice, voiceEnabled]);

  const closeHandoff = useCallback(() => {
    setHandoffOpen(false);
    setHandoffValues(undefined);
    onClose?.();
  }, [onClose]);

  const handleHandoffSaved = useCallback(() => {
    setHandoffOpen(false);
    setHandoffValues(undefined);
    onSaved?.();
    onClose?.();
  }, [onClose, onSaved]);

  const openHandoff = useCallback(() => {
    setVisible(false);
    setHandoffValues({
      recordTypeId: review.recordTypeId,
      recordTypeEffect: review.recordTypeId === null ? parsed.effect : undefined,
      amountCents: review.amountCents > 0 ? review.amountCents : undefined,
      name: effectiveName || undefined,
      categoryId: review.categoryId,
      paymentMethodId: review.paymentMethodId,
      date: review.date,
    });
    setHandoffOpen(true);
  }, [effectiveName, parsed.effect, review]);

  const handleSave = async () => {
    if (!group?.id || saving || !validation.canSave) return;
    if (
      review.recordTypeId === null ||
      review.categoryId === null ||
      review.paymentMethodId === null
    ) {
      return;
    }
    setSaving(true);
    try {
      const payload = buildQuickRecordPayload({
        amountCents: review.amountCents,
        name: effectiveName,
        recordTypeId: review.recordTypeId,
        categoryId: review.categoryId,
        paymentMethodId: review.paymentMethodId,
        date: review.date,
        groupId: group.id,
      });
      await saveRecord({ record: payload as Insertable<RecordEntry> });
      showToast({ message: t('toast.added'), type: 'success' });
      if (smartDefaults) {
        await rememberDefaults({
          lastTypeId: review.recordTypeId,
          lastCategoryId: review.categoryId,
          lastPaymentMethodId: review.paymentMethodId,
        });
      }
      const [rows, credits] = await Promise.all([
        fetchRecords(group.id),
        fetchPaidCreditsByGroup(group.id),
      ]);
      setRecords(rows ?? []);
      setPaidCredits(credits);
      refreshWidgets();
      onSaved?.();
      close();
    } catch (cause) {
      console.error('Error al guardar el registro:', cause);
      const message = cause instanceof Error ? cause.message : '';
      const knownKey = KNOWN_SAVE_ERRORS[message];
      if (knownKey) {
        showToast({ message: t(knownKey), type: 'error' });
      } else {
        const mapped = mapDatabaseError(cause, t('toast.error'));
        showToast({
          message: t(`dbErrors.${mapped.code}` as TranslationKey),
          type: 'error',
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const selectedType = catalogs.recordTypes.find(
    (type) => type.id === review.recordTypeId
  );
  const selectedCategory = catalogs.categories.find(
    (category) => category.id === review.categoryId
  );
  const selectedPayment = catalogs.paymentMethods.find(
    (method) => method.id === review.paymentMethodId
  );

  const chooseLabel = t('records.capture.chips.choose');

  const dateLabel = useMemo(() => {
    const date = new Date(review.date);
    const today = new Date(now);
    const sameDay =
      date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate();
    const shortMonth = t(monthKey(date.getMonth()) as TranslationKey)
      .slice(0, 3)
      .toLowerCase();
    if (sameDay) {
      return `${t('records.capture.today')}, ${date.getDate()} ${shortMonth}`;
    }
    return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
  }, [now, review.date, t]);

  const groupLabel = useMemo(() => {
    if (!group) return t('records.capture.groupFallback');
    const reference =
      group.period_start ??
      group.period_end ??
      new Date(group.year, group.month, 1).getTime();
    return `${group.group_name} · ${dateH.getStringMonthAndYear(
      String(reference)
    )}`;
  }, [dateH, group, t]);

  const visibleWarnings = parsed.warnings.filter((warning) => {
    if (warning.code === 'ambiguousCategory') {
      return review.categoryId === null;
    }
    if (warning.code === 'ambiguousPaymentMethod') {
      return review.paymentMethodId === null;
    }
    if (warning.code === 'missingAmount' && !text.trim()) return false;
    if (
      warning.code === 'missingType' ||
      warning.code === 'missingCategory' ||
      warning.code === 'missingPaymentMethod' ||
      warning.code === 'missingName'
    ) {
      return false;
    }
    return true;
  });

  const canUseVoice = voiceEnabled && voice.available;
  const listening = voice.listening;
  const editorTitle =
    editing === 'amount'
      ? t('records.capture.fields.amount')
      : editing === 'type'
        ? t('records.capture.fields.type')
        : editing === 'category'
          ? t('records.capture.fields.category')
          : editing === 'payment'
            ? t('records.capture.fields.payment')
            : editing === 'date'
              ? t('records.capture.fields.date')
              : '';

  const editorOptions = useMemo(() => {
    if (editing === 'type') {
      return catalogs.recordTypes.map((type) => ({
        label: type.name,
        value: type.id,
      }));
    }
    if (editing === 'category') {
      return catalogs.categories.map((category) => ({
        label: category.name,
        value: category.id,
      }));
    }
    if (editing === 'payment') {
      return catalogs.paymentMethods.map((method) => ({
        label: method.name,
        value: method.id,
      }));
    }
    return [];
  }, [catalogs, editing]);

  const editorSelected =
    editing === 'type'
      ? review.recordTypeId
      : editing === 'category'
        ? review.categoryId
        : editing === 'payment'
          ? review.paymentMethodId
          : null;

  const activeSuggestions = parsed.suggestedFields.filter((field) => {
    if (field === 'amount') return edits.amountCents === undefined;
    if (field === 'category') return edits.categoryId === undefined;
    return edits.paymentMethodId === undefined;
  });

  const applyEditorChoice = (value: number) => {
    if (editing === 'type') {
      updateEdit('recordTypeId', value);
    } else if (editing === 'category') {
      updateEdit('categoryId', value);
    } else if (editing === 'payment') {
      setEdits((previous) => ({
        ...previous,
        paymentMethodId: value,
        recordTypeId:
          previous.recordTypeId !== undefined
            ? previous.recordTypeId
            : suggestTypeForPaymentMethod({
                paymentMethodId: value,
                effect: parsed.effect,
                creditPayment: isCreditPayment,
                catalogs,
                paymentCreditTypeId: paymentCreditType ?? null,
                history: historyEntries,
              }),
      }));
    }
    setEditing(null);
  };

  const footer = (
    <View style={styles.footer}>
      <Button
        label={t('records.capture.cancel')}
        variant='outline'
        onPress={close}
        style={styles.footerButton}
      />
      {isCreditPayment ? (
        <Button
          label={t('records.capture.openForm')}
          onPress={openHandoff}
          style={styles.footerButton}
        />
      ) : (
        <Button
          label={
            saving ? t('records.capture.saving') : t('records.capture.save')
          }
          onPress={() => void handleSave()}
          disabled={!validation.canSave || saving || !group || listening}
          loading={saving}
          style={styles.footerButton}
        />
      )}
    </View>
  );

  const voiceButton = canUseVoice ? (
    <View
      style={[
        styles.micCircle,
        {
          backgroundColor: listening
            ? colors.primary
            : colors.toastInfoBg,
        },
      ]}
    >
      <IconButton
        label={
          listening
            ? t('records.capture.micStop')
            : t('records.capture.micStart')
        }
        size='sm'
        onPress={() => void handleVoicePress()}
        icon={
          <MaterialIcons
            name={listening ? 'stop' : 'keyboard-voice'}
            size={22}
            color={listening ? colors.onPrimary : colors.toastInfoText}
          />
        }
      />
    </View>
  ) : undefined;

  const exampleValues = [
    t('records.capture.examples.simple'),
    t('records.capture.examples.date'),
    t('records.capture.examples.income'),
    t('records.capture.examples.money'),
  ];

  return (
    <>
      <Modal
        visible={visible}
        onClose={close}
        title={t('records.capture.title')}
        closeLabel={t('close')}
        placement='bottom'
        scrollable
        footer={footer}
      >
        <Stack gap='md'>
          <Row justify='space-between' align='center' gap='sm'>
            <AppText variant='label' color='muted'>
              {t('records.capture.inputLabel')}
            </AppText>
            <AppText variant='helper' color='muted'>
              {t('records.capture.oneRecordHint')}
            </AppText>
          </Row>

          <TextField
            value={text}
            onChangeText={handleTextChange}
            placeholder={t('records.capture.placeholder')}
            multiline
            maxLength={240}
            autoCapitalize='sentences'
            editable={!saving}
            accessibilityLabel={t('records.capture.inputLabel')}
            rightIcon={voiceButton}
          />

          <AppText variant='helper' color='muted'>
            {listening
              ? t('records.capture.listeningHelper')
              : activeSuggestions.length > 0
                ? t('records.capture.historyHint')
                : t('records.capture.helper')}
          </AppText>

          {listening ? (
            <View
              style={[
                styles.listeningCard,
                {
                  backgroundColor: colors.toastInfoBg,
                  borderColor: colors.toastInfoText,
                },
              ]}
            >
              <MaterialIcons
                name='mic'
                size={22}
                color={colors.toastInfoText}
              />
              <View style={styles.listeningText}>
                <AppText
                  variant='label'
                  style={{ color: colors.toastInfoText }}
                >
                  {t('records.capture.listeningTitle')}
                </AppText>
                <AppText
                  variant='helper'
                  style={{ color: colors.toastInfoText }}
                >
                  {t('records.capture.listeningPrivacy')}
                </AppText>
              </View>
            </View>
          ) : null}

          {voice.error && !listening ? (
            <Stack gap='sm'>
              <InlineMessage
                variant='error'
                title={t('records.capture.voiceErrorTitle')}
                message={t(errorCode(voice.error))}
              />
              <Row gap='sm'>
                <Button
                  label={t('records.capture.openSettings')}
                  variant='outline'
                  size='sm'
                  onPress={() => {
                    void Linking.openSettings();
                  }}
                  style={styles.flexButton}
                />
                <Button
                  label={t('records.capture.keepTyping')}
                  variant='secondary'
                  size='sm'
                  onPress={clearVoiceError}
                  style={styles.flexButton}
                />
              </Row>
            </Stack>
          ) : null}

          {!catalogsLoaded ? (
            <AppText variant='helper' color='muted' align='center'>
              {t('records.capture.catalogsLoading')}
            </AppText>
          ) : !text.trim() ? (
            <View
              style={[
                styles.examplesCard,
                { backgroundColor: colors.surfaceMuted },
              ]}
            >
              <AppText variant='label' color='muted'>
                {t('records.capture.examplesTitle')}
              </AppText>
              <View style={styles.exampleChips}>
                {exampleValues.map((example) => (
                  <Pressable
                    key={example}
                    onPress={() => handleTextChange(example)}
                    accessibilityRole='button'
                    style={[
                      styles.exampleChip,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <AppText variant='caption' numberOfLines={1}>
                      {example}
                    </AppText>
                  </Pressable>
                ))}
              </View>
              <AppText variant='helper' color='muted' align='center'>
                {t('records.capture.privacy')}
              </AppText>
            </View>
          ) : (
            <Stack gap='md'>
              <View
                style={[
                  styles.resultCard,
                  { backgroundColor: colors.surfaceMuted },
                ]}
              >
                <Row justify='space-between' align='center' gap='sm'>
                  <AppText variant='label' color='muted'>
                    {t('records.capture.detected')}
                  </AppText>
                  <Badge
                    label={t(
                      `records.capture.confidence.${parsed.confidence}` as TranslationKey
                    )}
                    tone={
                      parsed.confidence === 'high'
                        ? 'success'
                        : parsed.confidence === 'medium'
                          ? 'warning'
                          : 'danger'
                    }
                    size='sm'
                  />
                </Row>

                <Pressable
                  onPress={() => setEditing('amount')}
                  accessibilityRole='button'
                  accessibilityLabel={`${t('records.capture.fields.amount')}: ${formatMoneyWithSymbol(
                    review.amountCents
                  )}`}
                  style={styles.amountRow}
                >
                  <AppText variant='title' style={{ color: colors.text }}>
                    {formatMoneyWithSymbol(review.amountCents)}
                  </AppText>
                  <MaterialIcons
                    name='edit'
                    size={20}
                    color={colors.textMuted}
                  />
                </Pressable>

                <TextField
                  label={t('records.capture.nameLabel')}
                  value={review.name}
                  onChangeText={(value) => updateEdit('name', value)}
                  placeholder={
                    isCreditPayment
                      ? t('records.capture.creditPaymentName')
                      : t('records.capture.nameLabel')
                  }
                  error={
                    text.trim().length > 0 && !effectiveName
                      ? t('records.capture.warnings.missingName')
                      : undefined
                  }
                />

                <View style={styles.chips}>
                  <CaptureChip
                    label={t('records.capture.chips.type')}
                    value={selectedType?.name ?? chooseLabel}
                    placeholder={!selectedType}
                    warning={!selectedType}
                    onPress={() => setEditing('type')}
                  />
                  <CaptureChip
                    label={t('records.capture.chips.category')}
                    value={selectedCategory?.name ?? chooseLabel}
                    placeholder={!selectedCategory}
                    warning={!selectedCategory}
                    onPress={() => setEditing('category')}
                  />
                  <CaptureChip
                    label={t('records.capture.chips.payment')}
                    value={selectedPayment?.name ?? chooseLabel}
                    placeholder={!selectedPayment}
                    warning={!selectedPayment}
                    onPress={() => setEditing('payment')}
                  />
                  <CaptureChip
                    label={t('records.capture.chips.date')}
                    value={dateLabel}
                    onPress={() => setEditing('date')}
                  />
                </View>
              </View>

              {visibleWarnings.map((warning, index) => {
                if (warning.code === 'creditPayment') {
                  return (
                    <InlineMessage
                      key={`credit-${index}`}
                      variant='warning'
                      title={t('records.capture.warnings.creditPaymentTitle')}
                      message={t('records.capture.warnings.creditPayment')}
                    />
                  );
                }
                if (
                  warning.code === 'ambiguousCategory' ||
                  warning.code === 'ambiguousPaymentMethod'
                ) {
                  const isCategory = warning.code === 'ambiguousCategory';
                  const candidates = warning.candidates ?? [];
                  return (
                    <InlineMessage
                      key={`${warning.code}-${index}`}
                      variant='warning'
                      message={t(
                        isCategory
                          ? 'records.capture.warnings.ambiguousCategory'
                          : 'records.capture.warnings.ambiguousPaymentMethod',
                        { count: candidates.length }
                      )}
                    >
                      <View style={styles.candidateRow}>
                        {candidates.map((candidate) => (
                          <Pressable
                            key={candidate.id}
                            onPress={() =>
                              isCategory
                                ? updateEdit('categoryId', candidate.id)
                                : updateEdit('paymentMethodId', candidate.id)
                            }
                            accessibilityRole='button'
                            style={[
                              styles.candidateChip,
                              {
                                borderColor: colors.toastWarningText,
                                backgroundColor: colors.surface,
                              },
                            ]}
                          >
                            <AppText
                              variant='caption'
                              style={{ color: colors.toastWarningText }}
                            >
                              {candidate.name}
                            </AppText>
                          </Pressable>
                        ))}
                      </View>
                    </InlineMessage>
                  );
                }
                if (warning.code === 'multipleAmounts') {
                  if (edits.amountCents !== undefined) return null;
                  return (
                    <InlineMessage
                      key={`amounts-${index}`}
                      variant='warning'
                      message={t(
                        'records.capture.warnings.multipleAmounts',
                        {
                          count: warning.count ?? 2,
                          amount: trimTrailingZeros(
                            formatMoney(warning.amountCents ?? review.amountCents)
                          ),
                        }
                      )}
                    />
                  );
                }
                if (warning.code === 'missingAmount') {
                  return (
                    <InlineMessage
                      key={`missing-amount-${index}`}
                      variant='warning'
                      message={t('records.capture.warnings.missingAmount')}
                    />
                  );
                }
                return null;
              })}

              <Row align='center' gap='sm'>
                <MaterialIcons
                  name='folder'
                  size={16}
                  color={colors.textMuted}
                />
                <AppText variant='helper' color='muted' style={styles.flex}>
                  {groupLabel}
                </AppText>
              </Row>

              {!group ? (
                <InlineMessage
                  variant='error'
                  message={t('records.capture.noGroup')}
                />
              ) : null}

              <Button
                label={t('records.capture.handoffLink')}
                variant='ghost'
                onPress={openHandoff}
                style={styles.handoffButton}
              />
            </Stack>
          )}
        </Stack>
      </Modal>

      <Modal
        visible={editing !== null}
        onClose={() => setEditing(null)}
        title={editorTitle}
        closeLabel={t('close')}
        placement='bottom'
        scrollable
      >
        {editing === 'amount' ? (
          <Stack gap='md'>
            <MoneyField
              label={t('records.capture.fields.amount')}
              value={review.amountCents}
              onChangeCents={(cents) => updateEdit('amountCents', cents)}
              autoFocus
            />
            <Button label={t('confirm')} onPress={() => setEditing(null)} />
          </Stack>
        ) : editing === 'date' ? (
          <DateField
            label={t('records.capture.fields.date')}
            value={review.date}
            onChange={(date) => {
              updateEdit('date', date);
              setEditing(null);
            }}
          />
        ) : (
          <Surface variant='outlined' padding='none'>
            {editorOptions.length === 0 ? (
              <AppText color='muted' align='center' style={styles.emptyEditor}>
                {t('noOptions')}
              </AppText>
            ) : (
              editorOptions.map((option, index) => (
                <ListItem
                  key={option.value}
                  title={option.label}
                  selected={option.value === editorSelected}
                  showDivider={index < editorOptions.length - 1}
                  onPress={() => applyEditorChoice(option.value)}
                />
              ))
            )}
          </Surface>
        )}
      </Modal>

      <AddItem
        open={handoffOpen}
        initialValues={handoffValues}
        onClose={closeHandoff}
        onSaved={handleHandoffSaved}
      />
    </>
  );
};

const styles = StyleSheet.create({
  footer: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  footerButton: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  flexButton: {
    flex: 1,
  },
  listeningCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  listeningText: {
    flex: 1,
    gap: 2,
  },
  micCircle: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  examplesCard: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  exampleChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  exampleChip: {
    flexGrow: 1,
    flexBasis: '45%',
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  resultCard: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  candidateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  candidateChip: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  handoffButton: {
    alignSelf: 'center',
  },
  emptyEditor: {
    padding: spacing.lg,
  },
});

export default QuickCaptureSheet;
