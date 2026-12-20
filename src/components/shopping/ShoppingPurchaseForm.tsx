import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  useCategories,
  usePaymentMethods,
  useShoppingListsRepository,
  useTableRepository,
} from '@/src/db';
import { mapDatabaseError } from '@/src/db/errors';
import type {
  ShoppingListView,
  ShoppingPurchaseMode,
  ShoppingRecordOption,
} from '@/src/db/repositories/shoppingLists';
import {
  CategoryOption,
  indexCategories,
} from '@/src/components/catalogs/categories';
import type { Category, RecordType } from '@/src/interfaces/schema';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useRecordImageAttachments } from '@/src/hooks/useRecordImageAttachments';
import useRecordsStore from '@/src/stores/RecordsStore';
import type { RecordPickerOption } from '@/src/components/records/RecordPicker';
import { RecordPicker } from '@/src/components/records/RecordPicker';
import { RecordImagesField } from '@/src/components/records/RecordImagesField';
import {
  SavingSourceField,
  useSavingOptions,
} from '@/src/components/savings/SavingSourceField';
import { formatMoneyWithSymbol } from '@/src/utils';
import { Button } from '@/src/ui/actions/Button';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { DateField } from '@/src/ui/forms/DateField';
import { MoneyField } from '@/src/ui/forms/MoneyField';
import { SelectField } from '@/src/ui/forms/SelectField';
import { Modal } from '@/src/ui/overlays/Modal';
import { AppText } from '@/src/ui/primitives/AppText';
import { Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';

type Props = {
  visible: boolean;
  list: ShoppingListView | null;
  initialAmountCents?: number | null;
  initialDate?: number | null;
  onClose: () => void;
  onSaved: () => void;
};

const shoppingErrorKey = (message: string) => {
  if (!message.startsWith('SHOPPING_')) return null;
  const suffix = message.slice('SHOPPING_'.length).toLowerCase();
  return suffix.replace(/_([a-z])/g, (_, letter: string) =>
    letter.toUpperCase()
  );
};

export const ShoppingPurchaseForm = ({
  visible,
  list,
  initialAmountCents,
  initialDate,
  onClose,
  onSaved,
}: Props) => {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { group } = useRecordsStore();
  const repository = useShoppingListsRepository();
  const categoriesRepository = useCategories();
  const paymentsRepository = usePaymentMethods();
  const recordTypesRepository = useTableRepository('RecordTypes');
  const savingOptions = useSavingOptions(visible);

  const [mode, setMode] = useState<ShoppingPurchaseMode>('create');
  const recordImages = useRecordImageAttachments(list?.record_id ?? null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(() => Date.now());
  const [recordTypeId, setRecordTypeId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState<number | null>(null);
  const [recordTypes, setRecordTypes] = useState<RecordType[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [payments, setPayments] = useState<
    { id?: number; method_name: string }[]
  >([]);
  const [linkedRecord, setLinkedRecord] =
    useState<ShoppingRecordOption | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !list) return;
    let active = true;
    setMode('create');
    setAmount(initialAmountCents ?? list.totalCents);
    const startDate = initialDate ?? Date.now();
    setDate(startDate);
    setLinkedRecord(null);
    setSavingId(null);
    setError(null);
    Promise.all([
      categoriesRepository.fetchCategories(),
      paymentsRepository.fetchPaymentMethods(),
      recordTypesRepository.fetchAll(),
    ]).then(([nextCategories, nextPayments, nextTypes]) => {
      if (!active) return;
      setCategories(nextCategories ?? []);
      setPayments(nextPayments ?? []);
      setRecordTypes((nextTypes ?? []) as RecordType[]);
      setCategoryId(nextCategories?.[0]?.id ?? null);
      setPaymentMethodId(nextPayments?.[0]?.id ?? null);
      const expenseType =
        (nextTypes ?? []).find((type) => type.effect === '-') ?? nextTypes?.[0];
      setRecordTypeId(expenseType?.id ?? null);
    });
    return () => {
      active = false;
    };
  }, [visible, list?.id, initialAmountCents, initialDate]);

  const recordTypeOptions = recordTypes.flatMap((type) =>
    type.id == null ? [] : [{ label: type.type_name, value: type.id }]
  );
  const categoryOptions = categories.flatMap((category) =>
    category.id == null ? []
      : [{ label: category.category_name, value: category.id }]
  );
  const categoryIndex = indexCategories(categories);
  const paymentOptions = payments.flatMap((payment) =>
    payment.id == null ? [] : [{ label: payment.method_name, value: payment.id }]
  );

  const selectedRecordLabel = useMemo(
    () =>
      linkedRecord
        ? t('shopping.record.linkedTo', { name: linkedRecord.name })
        : t('shopping.record.choose'),
    [linkedRecord, t]
  );

  const selectLinkedRecord = (option: RecordPickerOption) => {
    const next = option as ShoppingRecordOption;
    setLinkedRecord(next);
    setAmount(next.amount);
    setDate(next.date);
    setCategoryId(next.categoryId);
    setPaymentMethodId(next.paymentMethodId);
    setRecordTypeId(next.recordTypeId);
  };

  const fetchRecords = (search: string) =>
    repository.searchRecords({
      groupId: group?.id ?? null,
      amount,
      search,
    });

  const save = async () => {
    if (!list?.id) return;
    if (mode === 'none') {
      onClose();
      return;
    }
    if (amount <= 0) {
      setError(t('shopping.errors.amountRequired'));
      return;
    }
    if (mode === 'create') {
      if (!group?.id) {
        setError(t('shopping.errors.groupRequired'));
        return;
      }
      if (!recordTypeId) {
        setError(t('shopping.errors.recordTypeRequired'));
        return;
      }
      if (!categoryId) {
        setError(t('shopping.errors.categoryRequired'));
        return;
      }
      if (!paymentMethodId) {
        setError(t('shopping.errors.paymentRequired'));
        return;
      }
    }
    if (mode === 'link' && !linkedRecord) {
      setError(t('shopping.record.required'));
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const recordId = await repository.registerPurchase(list.id, {
        mode,
        amountCents: amount,
        date,
        groupId: group?.id ?? null,
        recordTypeId,
        categoryId,
        paymentMethodId,
        recordId: linkedRecord?.id ?? null,
        recordName: list.list_name,
        savingId,
      });
      if (recordId != null) await recordImages.commit(recordId);
      recordImages.reset();
      showToast({
        message: t('shopping.toast.purchaseRegistered'),
        type: 'success',
      });
      onSaved();
      onClose();
    } catch (cause) {
      if (__DEV__) console.warn('[shopping] purchase failed', cause);
      const message = cause instanceof Error ? cause.message : '';
      const key = shoppingErrorKey(message);
      if (key) {
        setError(t(`shopping.errors.${key}` as never));
      } else if (message === 'SAVING_INSUFFICIENT_FUNDS') {
        setError(t('savings.movement.insufficient'));
      } else if (message === 'CREDIT_CARD_SAVING_CONFLICT') {
        setError(t('savings.records.creditCardConflict'));
      } else {
        const mapped = mapDatabaseError(cause, t('toast.error'));
        setError(t(`dbErrors.${mapped.code}` as never));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal
        visible={visible}
        onClose={() => {
          recordImages.reset();
          onClose();
        }}
        title={t('shopping.record.title')}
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
              loading={busy}
              style={styles.footerButton}
            />
          </View>
        }
      >
        <Stack gap='md'>
          {list ? (
            <Surface variant='muted' padding='md'>
              <AppText variant='body' numberOfLines={1}>
                {list.list_name}
              </AppText>
              <AppText variant='caption' color='muted'>
                {t('shopping.total.label')}:{' '}
                {formatMoneyWithSymbol(list.totalCents)}
                {list.isPartial ? ` · ${t('shopping.total.partial', {
                  count: list.items.filter(
                    (item) => item.is_checked && item.price_cents == null
                  ).length,
                })}` : ''}
              </AppText>
            </Surface>
          ) : null}

          <SelectField<ShoppingPurchaseMode>
            label={t('shopping.record.mode')}
            value={mode}
            options={[
              { label: t('shopping.record.create'), value: 'create' },
              { label: t('shopping.record.link'), value: 'link' },
              { label: t('shopping.record.none'), value: 'none' },
            ]}
            onChange={(value) => {
              setMode(value);
              setError(null);
              if (value === 'link') setPickerVisible(true);
              if (value !== 'link') setLinkedRecord(null);
            }}
          />

          {mode !== 'none' ? (
            <>
              <MoneyField
                label={t('shopping.record.amount')}
                value={amount}
                onChangeCents={(value) => {
                  setAmount(value);
                  setLinkedRecord(null);
                }}
                required
              />
              <View style={styles.inlineActions}>
                <Button
                  label={t('shopping.record.useTotal')}
                  size='sm'
                  variant='ghost'
                  onPress={() => setAmount(list?.totalCents ?? 0)}
                />
                <AppText variant='caption' color='muted'>
                  {t('shopping.record.calculated')}:{' '}
                  {formatMoneyWithSymbol(list?.totalCents ?? 0)}
                </AppText>
              </View>
              <DateField
                label={t('shopping.record.date')}
                value={date}
                onChange={(value) => {
                  setDate(value);
                  setLinkedRecord(null);
                }}
              />
              <Surface variant='muted' padding='md'>
                <AppText variant='caption' color='muted'>
                  {t('shopping.record.groupActive')}
                </AppText>
                <AppText variant='body'>
                  {group?.group_name ?? t('shopping.record.groupRequired')}
                </AppText>
              </Surface>
            </>
          ) : null}

          {mode === 'link' ? (
            <Button
              label={selectedRecordLabel}
              variant='outline'
              onPress={() => setPickerVisible(true)}
            />
          ) : null}

          {mode === 'create' ? (
            <>
              <SelectField<number>
                label={t('shopping.record.recordType')}
                value={recordTypeId}
                options={recordTypeOptions}
                onChange={setRecordTypeId}
              />
              <SelectField<number>
                label={t('shopping.record.category')}
                value={categoryId}
                options={categoryOptions}
                onChange={setCategoryId}
                searchable
                renderValue={(option) => (
                  <CategoryOption
                    label={option?.label ?? t('shopping.record.category')}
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
              <SelectField<number>
                label={t('shopping.record.paymentMethod')}
                value={paymentMethodId}
                options={paymentOptions}
                onChange={setPaymentMethodId}
              />
              <SavingSourceField
                savings={savingOptions}
                value={savingId}
                onChange={setSavingId}
                paymentMethod={payments.find(
                  (payment) => payment.id === paymentMethodId
                )}
              />
            </>
          ) : null}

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

      <RecordPicker<ShoppingRecordOption>
        visible={pickerVisible}
        title={t('shopping.picker.title')}
        searchPlaceholder={t('shopping.picker.search')}
        emptyLabel={t('shopping.picker.empty')}
        footerLabel={formatMoneyWithSymbol(amount)}
        onClose={() => setPickerVisible(false)}
        onSelect={selectLinkedRecord}
        fetcher={fetchRecords}
      />
    </>
  );
};

const styles = StyleSheet.create({
  footer: { flex: 1, flexDirection: 'row', gap: 8 },
  footerButton: { flex: 1 },
  inlineActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
