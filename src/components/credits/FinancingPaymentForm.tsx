import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  useCategories,
  useFinancingsRepository,
  usePaymentMethods,
  useSharedParticipantsRepository,
  useTableRepository,
} from '@/src/db';
import type {
  FinancingLinkMode,
  FinancingRecordOption,
} from '@/src/db/repositories/financings';
import {
  CategoryOption,
  indexCategories,
} from '@/src/components/catalogs/categories';
import type {
  Category,
  FinancingPayment,
  FinancingWithRelations,
  RecordType,
} from '@/src/interfaces/schema';
import { mapDatabaseError } from '@/src/db/errors';
import type { FinancingSummary } from '@/src/domain/credits/summary';
import {
  buildPaymentBreakdown,
  type ExtraChargeType,
  type FinancingExtraMode,
} from '@/src/domain/credits/payments';
import { computeParticipantShares } from '@/src/domain/shared/split';
import { useLanguage } from '@/src/lang/LanguageContext';
import useRecordsStore from '@/src/stores/RecordsStore';
import { formatMoneyWithSymbol } from '@/src/utils';
import { Button } from '@/src/ui/actions/Button';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { DateField } from '@/src/ui/forms/DateField';
import { MoneyField } from '@/src/ui/forms/MoneyField';
import { SelectField } from '@/src/ui/forms/SelectField';
import { TextField } from '@/src/ui/forms/TextField';
import { Modal } from '@/src/ui/overlays/Modal';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { useRecordImageAttachments } from '@/src/hooks/useRecordImageAttachments';
import { RecordImagesField } from '@/src/components/records/RecordImagesField';
import {
  SavingSourceField,
  useSavingOptions,
} from '@/src/components/savings/SavingSourceField';
import { FinancingRecordPicker } from './FinancingRecordPicker';

type FinancingPaymentFormProps = {
  visible: boolean;
  financing: FinancingWithRelations | null;
  summary: FinancingSummary | null;
  payment?: FinancingPayment | null;
  initialDate?: number;
  defaultLinkMode?: FinancingLinkMode;
  onClose: () => void;
  onSaved: () => void;
};

const isSameDay = (left: number, right: number) => {
  const a = new Date(left);
  const b = new Date(right);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
};

export const FinancingPaymentForm = ({
  visible,
  financing,
  summary,
  payment,
  initialDate,
  defaultLinkMode = 'none',
  onClose,
  onSaved,
}: FinancingPaymentFormProps) => {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { group } = useRecordsStore();
  const repository = useFinancingsRepository();
  const participantsRepository = useSharedParticipantsRepository();
  const categoriesRepository = useCategories();
  const paymentMethodsRepository = usePaymentMethods();
  const recordTypesRepository = useTableRepository('RecordTypes');
  const savingOptions = useSavingOptions(visible);
  const [savingId, setSavingId] = useState<number | null>(null);
  const recordImages = useRecordImageAttachments(payment?.record_id ?? null);
  const [date, setDate] = useState(() => Date.now());
  const [amount, setAmount] = useState(0);
  const [extraAmount, setExtraAmount] = useState(0);
  const [extraMode, setExtraMode] =
    useState<FinancingExtraMode>('reduce_term');
  const [extraChargeType, setExtraChargeType] =
    useState<ExtraChargeType>('insurance');
  const [linkMode, setLinkMode] = useState<FinancingLinkMode>('none');
  const [linkedRecord, setLinkedRecord] =
    useState<FinancingRecordOption | null>(null);
  const [recordPickerVisible, setRecordPickerVisible] = useState(false);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState<number | null>(null);
  const [recordTypeId, setRecordTypeId] = useState<number | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<
    { id?: number; method_name: string }[]
  >([]);
  const [recordTypes, setRecordTypes] = useState<RecordType[]>([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sharedPercent, setSharedPercent] = useState(0);
  const [sharedParticipants, setSharedParticipants] = useState<
    { person_id: number; share_percent: number; share_mode: string; share_amount_cents: number | null }[]
  >([]);

  useEffect(() => {
    if (!visible) return;
    setDate(payment?.date ?? initialDate ?? Date.now());
    setAmount(payment?.amount_cents ?? summary?.monthlyPaymentCents ?? 0);
    const extraTerm = payment?.extra_principal_cents ?? 0;
    const extraReduce = payment?.extra_reduce_payment_cents ?? 0;
    setExtraAmount(extraTerm + extraReduce);
    setExtraMode(extraReduce > 0 ? 'reduce_payment' : 'reduce_term');
    setExtraChargeType(
      payment?.fees_cents != null && payment.fees_cents > 0
        ? 'fees'
        : 'insurance'
    );
    setLinkMode(payment?.record_id ? 'link' : defaultLinkMode);
    setLinkedRecord(null);
    setCategoryId(financing?.category_id ?? null);
    setPaymentMethodId(financing?.payment_method_id ?? null);
    setRecordTypeId(financing?.record_type_id ?? null);
    setSavingId(null);
    setNotes(payment?.notes ?? '');
    setError(null);
  }, [visible, summary, financing, payment, initialDate, defaultLinkMode]);

  useEffect(() => {
    if (!visible || !payment?.record_id) return;
    let active = true;
    repository.fetchRecordOption(payment.record_id).then((option) => {
      if (active && option) setLinkedRecord(option);
    });
    return () => {
      active = false;
    };
  }, [visible, payment?.id, payment?.record_id]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    Promise.all([
      categoriesRepository.fetchCategories(),
      paymentMethodsRepository.fetchPaymentMethods(),
      recordTypesRepository.fetchAll(),
    ]).then(([nextCategories, nextPayments, nextRecordTypes]) => {
      if (!active) return;
      setCategories(nextCategories ?? []);
      setPaymentMethods(nextPayments ?? []);
      setRecordTypes((nextRecordTypes ?? []) as RecordType[]);
      setCategoryId(
        (current) =>
          current ?? financing?.category_id ?? nextCategories?.[0]?.id ?? null
      );
      setPaymentMethodId(
        (current) =>
          current ??
          financing?.payment_method_id ??
          nextPayments?.[0]?.id ??
          null
      );
      const expenseTypes = (nextRecordTypes ?? []).filter(
        (type) => type.effect === '-'
      );
      setRecordTypeId(
        (current) =>
          current ?? financing?.record_type_id ?? expenseTypes[0]?.id ?? null
      );
    });
    return () => {
      active = false;
    };
  }, [visible, financing?.category_id, financing?.payment_method_id]);

  useEffect(() => {
    if (!visible || !financing?.id) {
      setSharedPercent(0);
      setSharedParticipants([]);
      return;
    }
    let active = true;
    participantsRepository
      .fetchFor('financing', financing.id)
      .then((rows) => {
        if (!active) return;
        setSharedParticipants(
          rows.map((row) => ({
            person_id: row.person_id,
            share_percent: row.share_percent,
            share_mode: row.share_mode,
            share_amount_cents: row.share_amount_cents ?? null,
          }))
        );
        setSharedPercent(
          Math.min(
            100,
            rows
              .filter((row) => row.share_mode !== 'amount')
              .reduce((total, row) => total + row.share_percent, 0)
          )
        );
      })
      .catch((cause) => {
        if (!active) return;
        if (__DEV__) console.warn('[financings] participants load failed', cause);
        setSharedPercent(0);
        setSharedParticipants([]);
        const mapped = mapDatabaseError(cause, t('toast.error'));
        showToast({
          message: t(`dbErrors.${mapped.code}` as never),
          type: 'error',
        });
      });
    return () => {
      active = false;
    };
  }, [visible, financing?.id]);

  const expected = summary?.monthlyPaymentCents ?? 0;
  const scheduled = summary?.schedule.paymentCents ?? expected;
  const breakdown = useMemo(
    () =>
      buildPaymentBreakdown({
        amountCents: amount,
        expectedCents: scheduled,
        scheduledRow: summary?.schedule.rows[0] ?? null,
        extraCents: extraAmount,
        extraMode,
        extraChargeType,
      }),
    [
      amount,
      scheduled,
      summary,
      extraAmount,
      extraMode,
      extraChargeType,
    ]
  );

  const sharedSplit = computeParticipantShares(
    breakdown.amountCents,
    sharedParticipants.map((participant) => ({
      personId: participant.person_id,
      shareMode: participant.share_mode as 'percent' | 'amount',
      sharePercent: participant.share_percent,
      shareAmountCents: participant.share_amount_cents,
    }))
  );
  const sharedAmount = sharedSplit.sharedCents;
  const ownAmount = sharedSplit.ownCents;
  const fixedSharedAmount = sharedParticipants
    .filter((participant) => participant.share_mode === 'amount')
    .reduce(
      (total, participant) => total + (participant.share_amount_cents ?? 0),
      0
    );
  const grossUp = (ownCents: number) =>
    sharedPercent >= 100
      ? ownCents + fixedSharedAmount
      : Math.round(
          (ownCents + fixedSharedAmount) / (1 - sharedPercent / 100)
        );

  const selectLinkedRecord = (option: FinancingRecordOption) => {
    setLinkedRecord(option);
    setDate(option.date);
    setAmount(grossUp(option.amount));
    setCategoryId(option.categoryId);
    setPaymentMethodId(option.paymentMethodId);
  };

  const save = async () => {
    if (!financing?.id || amount <= 0) {
      setError(t('financings.invalidFields'));
      return;
    }
    if (breakdown.status === 'amount_below_interest') {
      setError(t('financings.paymentBelowInterest'));
      return;
    }
    if (breakdown.status === 'extra_exceeds_available') {
      setError(
        t('financings.paymentExtraExceeds', {
          amount: formatMoneyWithSymbol(breakdown.availableForExtraCents),
        })
      );
      return;
    }
    if (linkMode === 'create') {
      if (!recordTypeId) {
        setError(t('financings.records.typeRequired'));
        return;
      }
      if (!group) {
        setError(t('financings.records.groupRequired'));
        return;
      }
      if (!categoryId) {
        setError(t('financings.records.categoryRequired'));
        return;
      }
      if (!paymentMethodId) {
        setError(t('financings.records.paymentRequired'));
        return;
      }
    }
    if (linkMode === 'link') {
      if (!linkedRecord) {
        setError(t('financings.records.recordRequired'));
        return;
      }
      if (Math.abs(ownAmount - linkedRecord.amount) > 1) {
        setError(t('financings.records.amountMismatch'));
        return;
      }
      if (!isSameDay(date, linkedRecord.date)) {
        setError(t('financings.records.dateMismatch'));
        return;
      }
    }

    setSaving(true);
    setError(null);
    try {
      const { recordId } = await repository.savePayment({
        id: payment?.id,
        financing_id: financing.id,
        date,
        amount_cents: breakdown.amountCents,
        principal_cents: breakdown.principalCents,
        interest_cents: breakdown.interestCents,
        insurance_cents: breakdown.insuranceCents,
        fees_cents: breakdown.feesCents,
        extra_principal_cents: breakdown.extraPrincipalCents,
        extra_reduce_payment_cents: breakdown.extraReducePaymentCents,
        is_shared: financing.is_shared ? 1 : 0,
        shared_amount_cents: financing.is_shared ? sharedAmount : null,
        group_id: group?.id ?? null,
        payment_method_id: paymentMethodId,
        notes: notes.trim() || null,
        record: {
          linkMode,
          recordId: linkedRecord?.id ?? null,
          groupId: group?.id ?? null,
          categoryId,
          paymentMethodId,
          recordTypeId,
          savingId,
        },
      });
      if (recordId != null) await recordImages.commit(recordId);
      recordImages.reset();
      showToast({ message: t('financings.paymentSaved'), type: 'success' });
      onSaved();
      onClose();
    } catch (cause) {
      if (__DEV__) console.warn('[financings] payment save failed', cause);
      const message = cause instanceof Error ? cause.message : '';
      setError(
        message === 'GROUP_REQUIRED'
          ? t('financings.records.groupRequired')
          : message === 'CATEGORY_REQUIRED'
            ? t('financings.records.categoryRequired')
            : message === 'PAYMENT_METHOD_REQUIRED'
              ? t('financings.records.paymentRequired')
              : message === 'RECORD_REQUIRED'
                ? t('financings.records.recordRequired')
                : message === 'RECORD_ALREADY_LINKED'
                  ? t('financings.records.alreadyLinked')
                  : message === 'RECORD_AMOUNT_MISMATCH'
                    ? t('financings.records.amountMismatch')
                    : message === 'RECORD_DATE_MISMATCH'
                      ? t('financings.records.dateMismatch')
                      : message === 'RECORD_TYPE_REQUIRED'
                        ? t('financings.records.typeRequired')
                        : message === 'SAVING_INSUFFICIENT_FUNDS'
                          ? t('savings.movement.insufficient')
                          : message === 'CREDIT_CARD_SAVING_CONFLICT'
                            ? t('savings.records.creditCardConflict')
                            : t('financings.invalidFields')
      );
    } finally {
      setSaving(false);
    }
  };

  const categoryOptions = categories.flatMap((category) =>
    category.id === undefined
      ? []
      : [{ label: category.category_name, value: category.id }]
  );
  const categoryIndex = indexCategories(categories);
  const paymentOptions = paymentMethods.flatMap((method) =>
    method.id === undefined
      ? []
      : [{ label: method.method_name, value: method.id }]
  );

  return (
    <>
      <Modal
        visible={visible}
        onClose={() => {
          recordImages.reset();
          onClose();
        }}
        title={
          payment ? t('financings.editPayment') : t('financings.addPayment')
        }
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
            {t('financings.agreedPayment')}: {formatMoneyWithSymbol(expected)}
          </AppText>
          {scheduled !== expected ? (
            <AppText variant='caption' color='muted'>
              {t('financings.expectedPayment')}:{' '}
              {formatMoneyWithSymbol(scheduled)}
            </AppText>
          ) : null}
          <DateField
            label={t('financings.paymentDate')}
            value={date}
            onChange={setDate}
          />
          <MoneyField
            label={t('financings.paymentAmount')}
            value={amount}
            onChangeCents={setAmount}
          />
          <Surface variant='muted' padding='md'>
            <Stack gap='sm'>
              <AppText weight='600'>{t('financings.extraSectionTitle')}</AppText>
              <AppText variant='caption' color='muted'>
                {t('financings.extraSectionHint')}
              </AppText>
          <MoneyField
            label={t('financings.extraAmount')}
            value={extraAmount}
            onChangeCents={setExtraAmount}
          />
          <AppText variant='caption' color='muted'>
            {t('financings.extraAmountHint')}
          </AppText>
          <AppText variant='caption' color='muted'>
            {t('financings.extraAmountAvailable', {
              amount: formatMoneyWithSymbol(breakdown.availableForExtraCents),
            })}
          </AppText>
          <SelectField<FinancingExtraMode>
            label={t('financings.extraMode')}
            value={extraMode}
            options={[
              {
                label: t('financings.strategies.reduce_term'),
                value: 'reduce_term',
              },
              {
                label: t('financings.strategies.reduce_payment'),
                value: 'reduce_payment',
              },
            ]}
            onChange={setExtraMode}
          />
          <AppText variant='caption' color='muted'>
            {t('financings.extraModeHint')}
          </AppText>
          {breakdown.status === 'amount_below_interest' ? (
            <InlineMessage
              variant='error'
              message={t('financings.paymentBelowInterest')}
            />
          ) : null}
          {breakdown.status === 'extra_exceeds_available' ? (
            <InlineMessage
              variant='error'
              message={t('financings.paymentExtraExceeds', {
                amount: formatMoneyWithSymbol(breakdown.availableForExtraCents),
              })}
            />
          ) : null}
            </Stack>
          </Surface>
          <Surface variant='muted' padding='md'>
            <Stack gap='xs'>
              <AppText weight='600'>
                {t('financings.paymentBreakdown')}
              </AppText>
              <Row justify='space-between'>
                <AppText color='muted'>{t('financings.interest')}</AppText>
                <AppText>
                  {formatMoneyWithSymbol(breakdown.interestCents)}
                </AppText>
              </Row>
              <Row justify='space-between'>
                <AppText color='muted'>{t('financings.principalLabel')}</AppText>
                <AppText>
                  {formatMoneyWithSymbol(breakdown.principalCents)}
                </AppText>
              </Row>
              {breakdown.extraPrincipalCents +
                breakdown.extraReducePaymentCents >
              0 ? (
                <Row justify='space-between'>
                  <AppText color='muted'>
                    {t('financings.extraAmount')} ·{' '}
                    {t(
                      extraMode === 'reduce_term'
                        ? 'financings.strategies.reduce_term'
                        : 'financings.strategies.reduce_payment'
                    )}
                  </AppText>
                  <AppText>
                    {formatMoneyWithSymbol(
                      breakdown.extraPrincipalCents +
                        breakdown.extraReducePaymentCents
                    )}
                  </AppText>
                </Row>
              ) : null}
              {breakdown.insuranceCents > 0 ? (
                <Row justify='space-between'>
                  <AppText color='muted'>{t('financings.insurance')}</AppText>
                  <AppText>
                    {formatMoneyWithSymbol(breakdown.insuranceCents)}
                  </AppText>
                </Row>
              ) : null}
              {breakdown.feesCents > 0 ? (
                <Row justify='space-between'>
                  <AppText color='muted'>{t('financings.fees')}</AppText>
                  <AppText>
                    {formatMoneyWithSymbol(breakdown.feesCents)}
                  </AppText>
                </Row>
              ) : null}
              <Row justify='space-between'>
                <AppText weight='600'>{t('financings.paymentTotal')}</AppText>
                <AppText weight='600'>
                  {formatMoneyWithSymbol(breakdown.amountCents)}
                </AppText>
              </Row>
              {sharedAmount > 0 ? (
                <>
                  <Row justify='space-between'>
                    <AppText color='muted'>{t('shared.total')}</AppText>
                    <AppText>
                      {formatMoneyWithSymbol(breakdown.amountCents)}
                    </AppText>
                  </Row>
                  <Row justify='space-between'>
                    <AppText color='muted'>{t('shared.own')}</AppText>
                    <AppText>{formatMoneyWithSymbol(ownAmount)}</AppText>
                  </Row>
                  <Row justify='space-between'>
                    <AppText color='muted'>{t('shared.totalShared')}</AppText>
                    <AppText>{formatMoneyWithSymbol(sharedAmount)}</AppText>
                  </Row>
                </>
              ) : null}
            </Stack>
          </Surface>
          {breakdown.extraChargeCents > 0 ? (
            <>
              <InlineMessage
                variant='warning'
                message={t('financings.paymentExtraWarning', {
                  amount: formatMoneyWithSymbol(breakdown.extraChargeCents),
                })}
              />
              <SelectField
                label={t('financings.extraChargeType')}
                value={extraChargeType}
                options={[
                  {
                    label: t('financings.extraChargeKinds.insurance'),
                    value: 'insurance',
                  },
                  {
                    label: t('financings.extraChargeKinds.fees'),
                    value: 'fees',
                  },
                ]}
                onChange={setExtraChargeType}
              />
            </>
          ) : null}

          <SelectField
            label={t('financings.records.mode')}
            value={linkMode}
            options={[
              {
                label: t('financings.records.create'),
                value: 'create',
              },
              {
                label: t('financings.records.link'),
                value: 'link',
              },
              {
                label: t('financings.records.none'),
                value: 'none',
              },
            ]}
            onChange={(value) => {
              setLinkMode(value);
              if (value === 'link') setRecordPickerVisible(true);
              if (value !== 'link') setLinkedRecord(null);
            }}
          />
          {linkMode === 'link' ? (
            <Button
              label={
                linkedRecord
                  ? t('financings.records.linkedTo', {
                      name: linkedRecord.name,
                    })
                  : t('financings.records.choose')
              }
              variant='outline'
              onPress={() => setRecordPickerVisible(true)}
            />
          ) : null}
          {linkMode === 'create' ? (
            <>
              <SelectField
                label={t('financings.recordType')}
                value={recordTypeId}
                options={recordTypes.flatMap((type) =>
                  type.id === undefined || type.effect !== '-'
                    ? []
                    : [{ label: type.type_name, value: type.id }]
                )}
                onChange={setRecordTypeId}
              />
              <SelectField
                label={t('financings.records.category')}
                value={categoryId}
                options={categoryOptions}
                onChange={setCategoryId}
                searchable
                renderValue={(option) => (
                  <CategoryOption
                    label={option?.label ?? t('financings.records.category')}
                    category={option ? categoryIndex.get(option.value) : undefined}
                  />
                )}
                renderOption={(option) => (
                  <CategoryOption
                    label={option.label}
                    category={categoryIndex.get(option.value)}
                  />
                )}
              />
              <SelectField
                label={t('financings.records.paymentMethod')}
                value={paymentMethodId}
                options={paymentOptions}
                onChange={setPaymentMethodId}
              />
              {!payment ? (
                <SavingSourceField
                  savings={savingOptions}
                  value={savingId}
                  onChange={setSavingId}
                  paymentMethod={paymentMethods.find(
                    (method) => method.id === paymentMethodId
                  )}
                />
              ) : null}
              {group ? (
                <AppText variant='caption' color='muted'>
                  {t('financings.records.group')}: {group.group_name}
                </AppText>
              ) : (
                <InlineMessage
                  variant='warning'
                  message={t('financings.records.groupRequired')}
                />
              )}
            </>
          ) : null}

          <TextField
            label={t('financings.notes')}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={2}
          />
          <RecordImagesField
            items={recordImages.items}
            maxReached={recordImages.maxReached}
            error={recordImages.error}
            onAdd={recordImages.add}
            onRemove={recordImages.remove}
          />
          {error ? <InlineMessage variant='error' message={error} /> : null}
        </Stack>
      </Modal>
      <FinancingRecordPicker
        visible={recordPickerVisible}
        date={date}
        amount={ownAmount}
        paymentId={payment?.id}
        onClose={() => setRecordPickerVisible(false)}
        onSelect={selectLinkedRecord}
      />
    </>
  );
};

const styles = StyleSheet.create({
  footer: { flex: 1, flexDirection: 'row', gap: 8 },
  footerButton: { flex: 1 },
});
