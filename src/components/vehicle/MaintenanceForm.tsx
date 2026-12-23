import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  useCategories,
  usePaymentMethods,
  useTableRepository,
  useVehicleMaintenanceRepository,
  useVehicleRemindersRepository,
  useVehicleSettingsRepository,
} from '@/src/db';
import type {
  VehicleExpenseOption,
  VehicleMaintenanceView,
} from '@/src/db/repositories/vehicle';
import {
  CategoryOption,
  indexCategories,
} from '@/src/components/catalogs/categories';
import type {
  Category,
  RecordType,
  Vehicle,
  VehicleSetting,
} from '@/src/interfaces/schema';
import useRecordsStore from '@/src/stores/RecordsStore';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useRecordImageAttachments } from '@/src/hooks/useRecordImageAttachments';
import { Button } from '@/src/ui/actions/Button';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { DateField } from '@/src/ui/forms/DateField';
import { MoneyField } from '@/src/ui/forms/MoneyField';
import { SelectField } from '@/src/ui/forms/SelectField';
import { SwitchField } from '@/src/ui/forms/SwitchField';
import { TextField } from '@/src/ui/forms/TextField';
import { ConfirmDialog } from '@/src/ui/overlays/Dialog';
import { Modal } from '@/src/ui/overlays/Modal';
import { AppText } from '@/src/ui/primitives/AppText';
import { formatMoneyWithSymbol } from '@/src/utils';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import {
  SavingSourceField,
  useSavingOptions,
} from '@/src/components/savings/SavingSourceField';
import { MaintenanceItemForm, type MaintenanceItemDraft } from './MaintenanceItemForm';
import { RecordImagesField } from '@/src/components/records/RecordImagesField';
import type { ReminderInitialData } from './ReminderForm';
import { VehicleExpensePicker } from './VehicleExpensePicker';

export type MaintenanceReminderRequest = {
  initialData: ReminderInitialData;
  replaceActiveType: string | null;
};

type MaintenanceFormProps = {
  visible: boolean;
  vehicle: Vehicle;
  entry?: VehicleMaintenanceView | null;
  onCreateReminder?: (request: MaintenanceReminderRequest) => void;
  onClose: () => void;
  onSaved: () => void;
};

const serviceTypes = [
  'oil_change',
  'tires',
  'brakes',
  'battery',
  'filter',
  'inspection',
  'repair',
  'other',
] as const;

const isSameDay = (left: number, right: number) => {
  const a = new Date(left);
  const b = new Date(right);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
};

export const MaintenanceForm = ({
  visible,
  vehicle,
  entry,
  onCreateReminder,
  onClose,
  onSaved,
}: MaintenanceFormProps) => {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { group } = useRecordsStore();
  const repository = useVehicleMaintenanceRepository();
  const remindersRepository = useVehicleRemindersRepository();
  const settingsRepository = useVehicleSettingsRepository();
  const categoriesRepository = useCategories();
  const paymentsRepository = usePaymentMethods();
  const recordTypesRepository = useTableRepository('RecordTypes');
  const savingOptions = useSavingOptions(visible);
  const [savingId, setSavingId] = useState<number | null>(null);
  const recordImages = useRecordImageAttachments(entry?.record_id ?? null);
  const [date, setDate] = useState(() => Date.now());
  const [odometer, setOdometer] = useState('');
  const [distanceUnit, setDistanceUnit] = useState<'mi' | 'km'>('mi');
  const [serviceType, setServiceType] = useState<(typeof serviceTypes)[number]>('oil_change');
  const [title, setTitle] = useState('');
  const [cost, setCost] = useState(0);
  const [vendor, setVendor] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<MaintenanceItemDraft[]>([]);
  const [itemFormVisible, setItemFormVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<MaintenanceItemDraft | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<{ id?: number; method_name: string }[]>([]);
  const [recordTypes, setRecordTypes] = useState<RecordType[]>([]);
  const [settings, setSettings] = useState<VehicleSetting[]>([]);
  const [groupId, setGroupId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState<number | null>(null);
  const [recordTypeId, setRecordTypeId] = useState<number | null>(null);
  const [linkMode, setLinkMode] = useState<'create' | 'link' | 'none'>('create');
  const [linkedRecord, setLinkedRecord] = useState<VehicleExpenseOption | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [createReminder, setCreateReminder] = useState(false);
  const [pendingReminder, setPendingReminder] =
    useState<ReminderInitialData | null>(null);
  const [replaceActiveType, setReplaceActiveType] = useState<string | null>(null);
  const [conflictVisible, setConflictVisible] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDate(entry?.date ?? Date.now());
    setOdometer(entry?.odometer?.toString() ?? '');
    setDistanceUnit(entry?.distance_unit === 'km' ? 'km' : (vehicle.distance_unit === 'km' ? 'km' : 'mi'));
    setServiceType((entry?.service_type as (typeof serviceTypes)[number]) ?? 'oil_change');
    setTitle(entry?.title ?? '');
    setCost(entry?.cost ?? 0);
    setVendor(entry?.vendor ?? '');
    setNotes(entry?.notes ?? '');
    setItems(entry?.items?.map((item) => ({
      name: item.name,
      notes: item.notes,
      quantity: item.quantity,
      unit: item.unit,
      cost: item.cost,
    })) ?? []);
    setLinkMode(entry?.record_id ? 'link' : 'create');
    setSavingId(null);
    setRecordTypeId(null);
    setLinkedRecord(
      entry?.record_id
        ? {
            id: entry.record_id,
            name: entry.record_name ?? '',
            amount: entry.record_amount ?? 0,
            date: entry.record_date ?? entry.date,
            categoryId: null,
            categoryName: '',
            paymentMethodId: null,
            paymentMethodName: '',
            groupId: null,
            groupName: '',
          }
        : null
    );
    setError(null);
    setCreateReminder(false);
    setPendingReminder(null);
    setReplaceActiveType(null);
    setConflictVisible(false);
  }, [visible, entry, vehicle.distance_unit]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    Promise.all([
      categoriesRepository.fetchCategories(),
      paymentsRepository.fetchPaymentMethods(),
      settingsRepository.fetchSettings(),
      recordTypesRepository.fetchAll(),
    ]).then(([nextCategories, nextPayments, nextSettings, nextRecordTypes]) => {
      if (!active) return;
      setCategories(nextCategories ?? []);
      setPaymentMethods(nextPayments ?? []);
      setSettings(nextSettings);
      setRecordTypes((nextRecordTypes ?? []) as RecordType[]);
      const key =
        serviceType === 'repair' || serviceType === 'tires' || serviceType === 'oil_change'
          ? serviceType
          : 'maintenance';
      const setting = nextSettings.find((item) => item.setting_key === key);
      setCategoryId(
        (current) =>
          current ??
          setting?.category_id ??
          nextCategories?.[0]?.id ??
          null
      );
      setPaymentMethodId(
        (current) =>
          current ??
          setting?.payment_method_id ??
          nextPayments?.[0]?.id ??
          null
      );
      const expenseTypes = (nextRecordTypes ?? []).filter(
        (type) => type.effect === '-'
      );
      setRecordTypeId(
        (current) =>
          current ?? setting?.record_type_id ?? expenseTypes[0]?.id ?? null
      );
    });
    return () => {
      active = false;
    };
  }, [visible, serviceType]);

  useEffect(() => {
    if (!visible) return;
    setGroupId(group?.id ?? null);
  }, [visible, group?.id]);

  const categoryOptions = useMemo(
    () =>
      categories.flatMap((category) =>
        category.id === undefined
          ? []
          : [{ label: category.category_name, value: category.id }]
      ),
    [categories]
  );
  const categoryIndex = useMemo(() => indexCategories(categories), [categories]);
  const paymentOptions = useMemo(
    () =>
      paymentMethods.flatMap((method) =>
        method.id === undefined ? [] : [{ label: method.method_name, value: method.id }]
      ),
    [paymentMethods]
  );
  const recordTypeOptions = useMemo(
    () =>
      recordTypes.flatMap((type) =>
        type.id === undefined || type.effect !== '-'
          ? []
          : [{ label: type.type_name, value: type.id }]
      ),
    [recordTypes]
  );


  const selectLinkedRecord = (option: VehicleExpenseOption) => {
    setLinkedRecord(option);
    setDate(option.date);
    setCost(option.amount);
  };

  const save = async () => {
    if (!vehicle.id || !title.trim()) {
      setError(t('vehicle.toast.empty'));
      return;
    }
    if (linkMode === 'create' && !recordTypeId) {
      setError(t('vehicle.records.recordTypeRequired'));
      return;
    }
    if (linkMode === 'create' && !groupId) {
      setError(t('vehicle.records.groupRequired'));
      return;
    }
    if (linkMode === 'create' && !categoryId) {
      setError(t('vehicle.records.categoryRequired'));
      return;
    }
    if (linkMode === 'create' && !paymentMethodId) {
      setError(t('vehicle.records.paymentRequired'));
      return;
    }
    if (linkMode === 'link' && !linkedRecord) {
      setError(t('vehicle.records.noResults'));
      return;
    }
    if (linkMode === 'link' && linkedRecord && cost !== linkedRecord.amount) {
      setError(t('vehicle.records.amountMismatch'));
      return;
    }
    if (
      linkMode === 'link' &&
      linkedRecord &&
      !isSameDay(date, linkedRecord.date)
    ) {
      setError(t('vehicle.records.dateMismatch'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { recordId } = await repository.saveMaintenance({
        id: entry?.id,
        vehicle_id: vehicle.id,
        date,
        odometer: odometer.trim() ? Number(odometer) : null,
        distance_unit: distanceUnit,
        service_type: serviceType,
        title: title.trim(),
        cost,
        vendor: vendor.trim() || null,
        notes: notes.trim() || null,
        items,
        finance: {
          linkMode,
          recordId: linkedRecord?.id,
          groupId,
          categoryId,
          paymentMethodId,
          recordTypeId,
          savingId,
        },
      });
      if (recordId != null) await recordImages.commit(recordId);
      recordImages.reset();
    } catch (cause) {
      if (__DEV__) console.warn('[vehicle] maintenance save failed', cause);
      const message = cause instanceof Error ? cause.message : '';
      setError(
        message === 'GROUP_REQUIRED'
          ? t('vehicle.records.groupRequired')
          : message === 'CATEGORY_REQUIRED'
            ? t('vehicle.records.categoryRequired')
            : message === 'PAYMENT_METHOD_REQUIRED'
              ? t('vehicle.records.paymentRequired')
              : message === 'RECORD_TYPE_REQUIRED'
                ? t('vehicle.records.recordTypeRequired')
                : message === 'SAVING_INSUFFICIENT_FUNDS'
                  ? t('savings.movement.insufficient')
                  : message === 'CREDIT_CARD_SAVING_CONFLICT'
                    ? t('savings.records.creditCardConflict')
                    : t('vehicle.toast.error')
      );
      setSaving(false);
      return;
    }

    showToast({ message: t('vehicle.toast.saved'), type: 'success' });
    onSaved();

    if (!createReminder || !vehicle.id || !onCreateReminder) {
      setSaving(false);
      onClose();
      return;
    }

    const draft: ReminderInitialData = {
      service_type: serviceType,
      title: title.trim(),
      last_service_date: date,
      last_service_odometer: odometer.trim() ? Number(odometer) : null,
      odometer_unit: odometer.trim() ? distanceUnit : null,
    };
    setPendingReminder(draft);

    try {
      const existing = await remindersRepository.findActiveReminder(
        vehicle.id,
        serviceType
      );
      if (existing) {
        setReplaceActiveType(serviceType);
        setConflictVisible(true);
      } else {
        onCreateReminder({ initialData: draft, replaceActiveType: null });
        onClose();
      }
    } catch (cause) {
      if (__DEV__) console.warn('[vehicle] reminder lookup failed', cause);
      onCreateReminder({ initialData: draft, replaceActiveType: null });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!entry?.id) return;
    setSaving(true);
    try {
      await repository.deleteMaintenance(entry.id, false);
      setConfirmDelete(false);
      showToast({ message: t('vehicle.toast.deleted'), type: 'success' });
      onSaved();
      onClose();
    } catch {
      setError(t('vehicle.toast.error'));
    } finally {
      setSaving(false);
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
        title={entry ? t('vehicle.maintenance.editTitle') : t('vehicle.maintenance.addTitle')}
        closeLabel={t('vehicle.actions.cancel')}
        scrollable
        footer={
          <View style={styles.footer}>
            {entry ? (
              <Button
                label={t('vehicle.actions.delete')}
                variant='danger'
                onPress={() => setConfirmDelete(true)}
                style={styles.footerButton}
              />
            ) : null}
            <Button
              label={t('vehicle.actions.cancel')}
              variant='outline'
              onPress={onClose}
              style={styles.footerButton}
            />
            <Button
              label={t('vehicle.actions.save')}
              onPress={save}
              loading={saving}
              style={styles.footerButton}
            />
          </View>
        }
      >
        <View style={styles.form}>
          <DateField label={t('vehicle.maintenance.date')} value={date} onChange={setDate} />
          <SelectField
            label={t('vehicle.records.mode')}
            value={linkMode}
            options={[
              { label: t('vehicle.records.create'), value: 'create' },
              { label: t('vehicle.records.link'), value: 'link' },
              { label: t('vehicle.records.none'), value: 'none' },
            ]}
            onChange={(value) => {
              setLinkMode(value);
              if (value === 'link') setPickerVisible(true);
              if (value !== 'link') setLinkedRecord(null);
            }}
          />
          {linkMode === 'link' ? (
            <Button
              label={
                linkedRecord
                  ? t('vehicle.records.linkedTo', { name: linkedRecord.name })
                  : t('vehicle.actions.chooseRecord')
              }
              variant='outline'
              onPress={() => setPickerVisible(true)}
            />
          ) : null}
          <TextField
            label={t('vehicle.maintenance.odometer')}
            value={odometer}
            onChangeText={setOdometer}
            keyboardType='decimal-pad'
          />
          <SelectField
            label={t('vehicle.vehicle.distanceUnit')}
            value={distanceUnit}
            options={[
              { label: t('vehicle.vehicle.miles'), value: 'mi' },
              { label: t('vehicle.vehicle.kilometers'), value: 'km' },
            ]}
            onChange={setDistanceUnit}
          />
          <SelectField
            label={t('vehicle.maintenance.serviceType')}
            value={serviceType}
            options={serviceTypes.map((type) => ({
              label: t(`vehicle.serviceTypes.${type}` as never),
              value: type,
            }))}
            onChange={setServiceType}
          />
          <TextField
            label={t('vehicle.maintenance.titleField')}
            required
            value={title}
            onChangeText={setTitle}
          />
          <MoneyField
            label={t('vehicle.maintenance.cost')}
            value={cost}
            onChangeCents={setCost}
          />
          <TextField
            label={t('vehicle.maintenance.vendor')}
            value={vendor}
            onChangeText={setVendor}
          />
          <TextField
            label={t('vehicle.maintenance.notes')}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
          />
          <SwitchField
            label={t('vehicle.maintenance.createReminder')}
            tooltip={{
              title: t('vehicle.maintenance.createReminder'),
              body: t('vehicle.maintenance.createReminderHint'),
            }}
            value={createReminder}
            onChange={setCreateReminder}
          />
          <Stack gap='sm'>
            <Button
              label={t('vehicle.maintenance.addItem')}
              variant='outline'
              onPress={() => {
                setEditingItem(null);
                setItemFormVisible(true);
              }}
            />
            {items.map((item, index) => (
              <ListItem
                key={`${item.name}-${index}`}
                title={item.name}
                subtitle={
                  [
                    item.notes,
                    item.quantity != null || item.unit
                      ? [
                          item.quantity != null ? `× ${item.quantity}` : null,
                          item.unit,
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || undefined
                }
                trailing={
                  <Stack gap='xxs' align='flex-end'>
                    {item.cost != null ? (
                      <AppText variant='caption'>
                        {formatMoneyWithSymbol(item.cost)}
                      </AppText>
                    ) : null}
                    <Button
                      label={t('vehicle.actions.edit')}
                      variant='ghost'
                      size='sm'
                      onPress={() => {
                        setEditingItem(item);
                        setItemFormVisible(true);
                      }}
                    />
                  </Stack>
                }
                showDivider={index < items.length - 1}
              />
            ))}
            {items.length > 0 ? (
              <Row justify='space-between'>
                <AppText variant='caption' weight='600'>
                  {t('vehicle.maintenance.partsTotal')}
                </AppText>
                <AppText variant='caption' weight='600'>
                  {formatMoneyWithSymbol(
                    items.reduce((sum, item) => sum + (item.cost ?? 0), 0)
                  )}
                </AppText>
              </Row>
            ) : null}
          </Stack>
          {linkMode === 'create' ? (
            <>
              <SelectField
                label={t('vehicle.records.recordType')}
                value={recordTypeId}
                options={recordTypeOptions}
                onChange={setRecordTypeId}
              />
              <SelectField
                label={t('vehicle.records.category')}
                value={categoryId}
                options={categoryOptions}
                onChange={setCategoryId}
                searchable
                renderValue={(option) => (
                  <CategoryOption
                    label={option?.label ?? t('vehicle.records.category')}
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
                label={t('vehicle.records.paymentMethod')}
                value={paymentMethodId}
                options={paymentOptions}
                onChange={setPaymentMethodId}
              />
              {!entry ? (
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
                  {t('vehicle.records.group')}: {group.group_name}
                </AppText>
              ) : (
                <InlineMessage variant='warning' message={t('vehicle.records.groupRequired')} />
              )}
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
        </View>
      </Modal>
      <MaintenanceItemForm
        visible={itemFormVisible}
        item={editingItem}
        onClose={() => setItemFormVisible(false)}
        onSave={(item) => {
          setItems((current) => {
            if (editingItem) {
              return current.map((value) => (value === editingItem ? item : value));
            }
            return [...current, item];
          });
        }}
      />
      <VehicleExpensePicker
        visible={pickerVisible}
        date={date}
        amount={cost}
        onClose={() => setPickerVisible(false)}
        onSelect={selectLinkedRecord}
      />
      <ConfirmDialog
        visible={confirmDelete}
        title={t('vehicle.actions.delete')}
        message={t('vehicle.confirm.deleteMaintenance')}
        confirmLabel={t('vehicle.actions.delete')}
        cancelLabel={t('vehicle.actions.cancel')}
        tone='danger'
        loading={saving}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
      <ConfirmDialog
        visible={conflictVisible}
        title={t('vehicle.confirm.replaceReminderTitle')}
        message={t('vehicle.confirm.replaceReminder', {
          type: t(`vehicle.serviceTypes.${serviceType}` as never),
        })}
        confirmLabel={t('vehicle.confirm.replaceReminderConfirm')}
        cancelLabel={t('vehicle.confirm.replaceReminderCancel')}
        onConfirm={() => {
          setConflictVisible(false);
          if (pendingReminder && onCreateReminder) {
            onCreateReminder({
              initialData: pendingReminder,
              replaceActiveType,
            });
          }
          onClose();
        }}
        onCancel={() => {
          setConflictVisible(false);
          onClose();
        }}
      />
    </>
  );
};

const styles = StyleSheet.create({
  form: { gap: 16 },
  footer: { flex: 1, flexDirection: 'row', gap: 8 },
  footerButton: { flex: 1 },
});


