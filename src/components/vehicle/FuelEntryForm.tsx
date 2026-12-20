import React, { useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StyleSheet, View } from 'react-native';

import {
  useCategories,
  usePaymentMethods,
  useTableRepository,
  useVehicleFuelRepository,
  useVehicleSettingsRepository,
} from '@/src/db';
import type { VehicleFuelEntryView } from '@/src/db/repositories/vehicle';
import type { VehicleExpenseOption } from '@/src/db/repositories/vehicle';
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
import { resolveOdometerMode } from '@/src/domain/vehicle/fuel';
import useRecordsStore from '@/src/stores/RecordsStore';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useFormatDate } from '@/src/hooks/useFormatDate';
import { useRecordImageAttachments } from '@/src/hooks/useRecordImageAttachments';
import { formatMoneyWithSymbol } from '@/src/utils';
import { Button } from '@/src/ui/actions/Button';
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
import { Surface } from '@/src/ui/primitives/Surface';
import { VehicleExpensePicker } from './VehicleExpensePicker';
import { RecordImagesField } from '@/src/components/records/RecordImagesField';

type FuelEntryFormProps = {
  visible: boolean;
  vehicle: Vehicle;
  entry?: VehicleFuelEntryView | null;
  isFirstEntry?: boolean;
  onClose: () => void;
  onSaved: () => void;
};

const parseNumber = (value: string) => {
  const normalized = value.replace(',', '.').replace(/[^0-9.]/g, '');
  const number = Number(normalized);
  return Number.isFinite(number) ? number : 0;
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

const unitStorageKey = (vehicleId?: number) =>
  vehicleId ? `vehicleFuelUnits:${vehicleId}` : null;

export const FuelEntryForm = ({
  visible,
  vehicle,
  entry,
  isFirstEntry = false,
  onClose,
  onSaved,
}: FuelEntryFormProps) => {
  const { t } = useLanguage();
  const { formatDate } = useFormatDate();
  const { showToast } = useToast();
  const { group } = useRecordsStore();
  const repository = useVehicleFuelRepository();
  const settingsRepository = useVehicleSettingsRepository();
  const categoriesRepository = useCategories();
  const paymentsRepository = usePaymentMethods();
  const recordTypesRepository = useTableRepository('RecordTypes');
  const [date, setDate] = useState(() => Date.now());
  const [odometerMode, setOdometerMode] = useState<'odometer' | 'distance'>('odometer');
  const odometerModeTouched = useRef(false);
  const [odometer, setOdometer] = useState('');
  const [distance, setDistance] = useState('');
  const [distanceUnit, setDistanceUnit] = useState<'mi' | 'km'>('mi');
  const [volume, setVolume] = useState('');
  const [volumeUnit, setVolumeUnit] = useState<'gal' | 'L'>('gal');
  const [pricePerUnit, setPricePerUnit] = useState(0);
  const [totalCost, setTotalCost] = useState(0);
  const [inferredField, setInferredField] = useState<
    'volume' | 'price' | 'total' | null
  >(null);
  const [isFullTank, setIsFullTank] = useState(true);
  const [isBaseline, setIsBaseline] = useState(false);
  const [station, setStation] = useState('');
  const [notes, setNotes] = useState('');
  const recordImages = useRecordImageAttachments(entry?.record_id ?? null);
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

  useEffect(() => {
    if (!visible) return;
    let active = true;
    const baseline = Boolean(entry?.is_baseline);
    setDate(entry?.date ?? Date.now());
    setOdometerMode(
      resolveOdometerMode({
        isBaseline: baseline,
        isEditing: Boolean(entry),
        hasManualOdometer:
          entry?.odometer != null && entry.odometer_source !== 'inferred',
      })
    );
    odometerModeTouched.current = false;
    setOdometer(entry?.odometer?.toString() ?? '');
    setDistance(entry?.distance_traveled?.toString() ?? '');
    setDistanceUnit(
      entry?.distance_unit === 'km' || entry?.distance_unit === 'mi'
        ? entry.distance_unit
        : vehicle.distance_unit === 'km'
          ? 'km'
          : 'mi'
    );
    setVolume(entry?.volume?.toString() ?? '');
    setVolumeUnit(
      entry?.volume_unit === 'gal' || entry?.volume_unit === 'L'
        ? entry.volume_unit
        : vehicle.volume_unit === 'L'
          ? 'L'
          : 'gal'
    );
    setPricePerUnit(entry?.price_per_unit ?? 0);
    setTotalCost(entry?.total_cost ?? 0);
    setInferredField(null);
    setIsBaseline(baseline);
    setIsFullTank(entry ? Boolean(entry.is_full_tank) : true);
    setStation(entry?.station ?? '');
    setNotes(entry?.notes ?? '');
    setLinkMode(baseline ? 'none' : entry?.record_id ? 'link' : 'create');
    setRecordTypeId(null);
    setLinkedRecord(
      entry?.record_id && !baseline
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

    if (!entry) {
      const key = unitStorageKey(vehicle.id);
      if (key) {
        AsyncStorage.getItem(key)
          .then((raw) => {
            if (!active || !raw) return;
            try {
              const stored = JSON.parse(raw) as {
                distanceUnit?: string;
                volumeUnit?: string;
                odometerMode?: string;
              };
              if (stored.distanceUnit === 'km' || stored.distanceUnit === 'mi') {
                setDistanceUnit(stored.distanceUnit);
              }
              if (stored.volumeUnit === 'L' || stored.volumeUnit === 'gal') {
                setVolumeUnit(stored.volumeUnit);
              }
              if (
                !odometerModeTouched.current &&
                (stored.odometerMode === 'odometer' ||
                  stored.odometerMode === 'distance')
              ) {
                setOdometerMode(stored.odometerMode);
              }
            } catch {
              // Ignore corrupted preferences and keep the vehicle defaults.
            }
          })
          .catch(() => {
            // Preferences are optional.
          });
      }
    }

    return () => {
      active = false;
    };
  }, [visible, entry, vehicle.distance_unit, vehicle.volume_unit, vehicle.id]);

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
    });
    return () => {
      active = false;
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    setGroupId(group?.id ?? null);
  }, [visible, group?.id, date]);

  useEffect(() => {
    if (!visible || entry || isBaseline) return;
    const fuelSetting = settings.find((item) => item.setting_key === 'fuel');
    const fallbackCategory =
      categories.find((category) =>
        /gas|fuel|combustible/i.test(category.category_name)
      ) ?? categories[0];
    setCategoryId(
      (current) =>
        current ?? fuelSetting?.category_id ?? fallbackCategory?.id ?? null
    );
    setPaymentMethodId(
      (current) =>
        current ?? fuelSetting?.payment_method_id ?? paymentMethods[0]?.id ?? null
    );
    const expenseTypes = recordTypes.filter((type) => type.effect === '-');
    setRecordTypeId(
      (current) => current ?? fuelSetting?.record_type_id ?? expenseTypes[0]?.id ?? null
    );
  }, [visible, settings, entry, isBaseline, categories, paymentMethods, recordTypes]);

  const volumeNumber = parseNumber(volume);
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


  const setVolumeAndRecalculate = (value: string) => {
    setVolume(value);
    const parsed = parseNumber(value);
    if (parsed <= 0) return;

    if (inferredField === 'price' && totalCost > 0) {
      setPricePerUnit(Math.round(totalCost / parsed));
      setInferredField('price');
    } else if (pricePerUnit > 0) {
      setTotalCost(Math.round(parsed * pricePerUnit));
      setInferredField('total');
    } else if (totalCost > 0) {
      setPricePerUnit(Math.round(totalCost / parsed));
      setInferredField('price');
    }
  };

  const setPriceAndRecalculate = (value: number) => {
    setPricePerUnit(value);
    if (value <= 0) return;

    if (inferredField === 'volume' && totalCost > 0) {
      setVolume((totalCost / value).toFixed(4));
      setInferredField('volume');
    } else if (volumeNumber > 0) {
      setTotalCost(Math.round(value * volumeNumber));
      setInferredField('total');
    } else if (totalCost > 0) {
      setVolume((totalCost / value).toFixed(4));
      setInferredField('volume');
    }
  };

  const setTotalAndRecalculate = (value: number) => {
    setTotalCost(value);
    if (value <= 0) return;

    if (inferredField === 'volume' && pricePerUnit > 0) {
      setVolume((value / pricePerUnit).toFixed(4));
      setInferredField('volume');
    } else if (inferredField === 'price' && volumeNumber > 0) {
      setPricePerUnit(Math.round(value / volumeNumber));
      setInferredField('price');
    } else if (volumeNumber > 0) {
      setPricePerUnit(Math.round(value / volumeNumber));
      setInferredField('price');
    } else if (pricePerUnit > 0) {
      setVolume((value / pricePerUnit).toFixed(4));
      setInferredField('volume');
    }
  };

  const selectLinkedRecord = (option: VehicleExpenseOption) => {
    setLinkedRecord(option);
    setDate(option.date);
    setTotalCost(option.amount);
    if (volumeNumber > 0) {
      setPricePerUnit(Math.round(option.amount / volumeNumber));
      setInferredField('price');
    } else if (pricePerUnit > 0) {
      setVolume((option.amount / pricePerUnit).toFixed(4));
      setInferredField('volume');
    } else {
      setInferredField('total');
    }
  };

  const persistUnits = async () => {
    if (entry) return;
    const key = unitStorageKey(vehicle.id);
    if (!key) return;
    try {
      await AsyncStorage.setItem(
        key,
        JSON.stringify(
          isBaseline
            ? { distanceUnit, volumeUnit }
            : { distanceUnit, volumeUnit, odometerMode }
        )
      );
    } catch {
      // Preferences are optional.
    }
  };

  const onOdometerModeChange = (mode: 'odometer' | 'distance') => {
    odometerModeTouched.current = true;
    setOdometerMode(mode);
  };

  const save = async () => {
    if (!vehicle.id) {
      setError(t('vehicle.toast.empty'));
      return;
    }

    if (isBaseline) {
      if (!odometer.trim() || Number(odometer) <= 0) {
        setError(t('vehicle.fuel.baselineOdometerRequired'));
        return;
      }
      setSaving(true);
      setError(null);
      try {
        const { recordId } = await repository.saveFuelEntry({
          id: entry?.id,
          vehicle_id: vehicle.id,
          date,
          odometer: Number(odometer),
          odometer_source: 'manual',
          distance_unit: distanceUnit,
          distance_traveled: null,
          distance_source: null,
          volume: null,
          volume_unit: volumeUnit,
          price_per_unit: null,
          total_cost: null,
          is_full_tank: 0,
          is_baseline: 1,
          station: null,
          notes: notes.trim() || null,
          finance: { linkMode: 'none' },
        });
        if (recordId != null) await recordImages.commit(recordId);
        recordImages.reset();
        await persistUnits();
        showToast({ message: t('vehicle.toast.saved'), type: 'success' });
        onSaved();
        onClose();
      } catch (cause) {
        if (__DEV__) console.warn('[vehicle] fuel baseline save failed', cause);
        const message = cause instanceof Error ? cause.message : '';
        setError(
          message === 'BASELINE_NOT_ALLOWED'
            ? t('vehicle.fuel.baselineNotAllowed')
            : message === 'ODOMETER_REQUIRED'
              ? t('vehicle.fuel.baselineOdometerRequired')
              : t('vehicle.toast.error')
        );
      } finally {
        setSaving(false);
      }
      return;
    }

    if (volumeNumber <= 0 || totalCost <= 0 || pricePerUnit <= 0) {
      setError(t('vehicle.toast.empty'));
      return;
    }

    const odometerValue =
      odometerMode === 'odometer' && odometer.trim()
        ? Number(odometer)
        : null;
    const distanceValue =
      odometerMode === 'distance' && distance.trim()
        ? Number(distance)
        : null;

    if (
      isFullTank &&
      odometerMode === 'odometer' &&
      !(odometerValue != null && odometerValue > 0)
    ) {
      setError(t('vehicle.fuel.fullTankOdometerRequired'));
      return;
    }
    if (
      isFullTank &&
      odometerMode === 'distance' &&
      !(distanceValue != null && distanceValue > 0)
    ) {
      setError(t('vehicle.fuel.fullTankDistanceRequired'));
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
    if (
      linkMode === 'link' &&
      linkedRecord &&
      totalCost !== linkedRecord.amount
    ) {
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
      const { recordId } = await repository.saveFuelEntry({
        id: entry?.id,
        vehicle_id: vehicle.id,
        date,
        odometer: odometerValue,
        odometer_source:
          odometerValue != null && odometerValue > 0 ? 'manual' : null,
        distance_unit: distanceUnit,
        distance_traveled: distanceValue,
        distance_source: distanceValue != null ? 'manual' : null,
        volume: volumeNumber,
        volume_unit: volumeUnit,
        price_per_unit: pricePerUnit,
        total_cost: totalCost,
        is_full_tank: isFullTank ? 1 : 0,
        is_baseline: 0,
        station: station.trim() || null,
        notes: notes.trim() || null,
        finance: {
          linkMode,
          recordId: linkedRecord?.id,
          groupId,
          categoryId,
          paymentMethodId,
          recordTypeId,
        },
      });
      if (recordId != null) await recordImages.commit(recordId);
      recordImages.reset();
      await persistUnits();
      showToast({ message: t('vehicle.toast.saved'), type: 'success' });
      onSaved();
      onClose();
    } catch (cause) {
      if (__DEV__) console.warn('[vehicle] fuel save failed', cause);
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
                : message === 'PREVIOUS_ODOMETER_REQUIRED'
                ? t('vehicle.fuel.previousOdometerRequired')
                : message === 'BASELINE_NOT_ALLOWED'
                  ? t('vehicle.fuel.baselineNotAllowed')
                  : t('vehicle.toast.error')
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!entry?.id) return;
    setSaving(true);
    try {
      await repository.deleteFuelEntry(entry.id, false);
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
        title={
          entry?.is_baseline
            ? t('vehicle.fuel.editBaselineTitle')
            : isBaseline
              ? t('vehicle.fuel.baselineTitle')
              : entry
                ? t('vehicle.fuel.editTitle')
                : t('vehicle.fuel.addTitle')
        }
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
          {!entry && isFirstEntry ? (
            <SwitchField
              label={t('vehicle.fuel.baselineMode')}
              tooltip={{
                title: t('vehicle.fuel.baselineMode'),
                body: t('vehicle.fuel.baselineHint'),
              }}
              value={isBaseline}
              onChange={(value) => {
                setIsBaseline(value);
                if (value) {
                  setOdometerMode('odometer');
                  setLinkMode('none');
                  setLinkedRecord(null);
                } else {
                  setLinkMode('create');
                }
              }}
            />
          ) : null}
          {Boolean(entry?.is_baseline) ? (
            <InlineMessage
              variant='info'
              message={t('vehicle.fuel.baselineHint')}
            />
          ) : null}
          <DateField label={t('vehicle.fuel.date')} value={date} onChange={setDate} />
          {!isBaseline ? (
            <>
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
                <>
                  <Button
                    label={
                      linkedRecord
                        ? t('vehicle.records.linkedTo', {
                            name: linkedRecord.name,
                          })
                        : t('vehicle.actions.chooseRecord')
                    }
                    variant='outline'
                    onPress={() => setPickerVisible(true)}
                  />
                  {linkedRecord ? (
                    <Surface variant='muted' padding='md'>
                      <View style={styles.compareRow}>
                        <AppText variant='caption' color='muted'>
                          {t('vehicle.records.fuelAmount')}
                        </AppText>
                        <AppText>{formatMoneyWithSymbol(totalCost)}</AppText>
                      </View>
                      <View style={styles.compareRow}>
                        <AppText variant='caption' color='muted'>
                          {t('vehicle.records.linkedAmount')}
                        </AppText>
                        <AppText>
                          {formatMoneyWithSymbol(linkedRecord.amount)}
                        </AppText>
                      </View>
                      <View style={styles.compareRow}>
                        <AppText variant='caption' color='muted'>
                          {t('vehicle.records.fuelDate')}
                        </AppText>
                        <AppText>
                          {formatDate(date)}
                        </AppText>
                      </View>
                      <View style={styles.compareRow}>
                        <AppText variant='caption' color='muted'>
                          {t('vehicle.records.linkedDate')}
                        </AppText>
                        <AppText>
                          {formatDate(linkedRecord.date)}
                        </AppText>
                      </View>
                      {totalCost !== linkedRecord.amount ||
                      !isSameDay(date, linkedRecord.date) ? (
                        <InlineMessage
                          variant='warning'
                          message={t('vehicle.records.compareHint')}
                        />
                      ) : null}
                    </Surface>
                  ) : null}
                </>
              ) : null}
            </>
          ) : null}
          <SelectField
            label={t('vehicle.vehicle.distanceUnit')}
            value={distanceUnit}
            options={[
              { label: t('vehicle.vehicle.miles'), value: 'mi' },
              { label: t('vehicle.vehicle.kilometers'), value: 'km' },
            ]}
            onChange={setDistanceUnit}
          />
          {!isBaseline ? (
            <SelectField
              label={t('vehicle.fuel.useOdometer')}
              value={odometerMode}
              options={[
                { label: t('vehicle.fuel.useOdometer'), value: 'odometer' },
                { label: t('vehicle.fuel.useDistance'), value: 'distance' },
              ]}
              onChange={onOdometerModeChange}
            />
          ) : null}
          {isBaseline || odometerMode === 'odometer' ? (
            <TextField
              label={t('vehicle.fuel.odometer')}
              value={odometer}
              onChangeText={setOdometer}
              keyboardType='decimal-pad'
            />
          ) : (
            <TextField
              label={t('vehicle.fuel.distanceTraveled')}
              value={distance}
              onChangeText={setDistance}
              keyboardType='decimal-pad'
            />
          )}
          {!isBaseline && !isFullTank ? (
            <InlineMessage
              variant='info'
              message={t('vehicle.fuel.partialOdometerHint')}
            />
          ) : null}
          {!isBaseline ? (
            <>
              <SelectField
                label={t('vehicle.vehicle.volumeUnit')}
                value={volumeUnit}
                options={[
                  { label: t('vehicle.vehicle.gallons'), value: 'gal' },
                  { label: t('vehicle.vehicle.liters'), value: 'L' },
                ]}
                onChange={setVolumeUnit}
              />
              <TextField
                label={t('vehicle.fuel.volume')}
                value={volume}
                onChangeText={setVolumeAndRecalculate}
                keyboardType='decimal-pad'
              />
              <MoneyField
                label={t('vehicle.fuel.pricePerUnit')}
                value={pricePerUnit}
                onChangeCents={setPriceAndRecalculate}
              />
              <MoneyField
                label={t('vehicle.fuel.total')}
                value={totalCost}
                onChangeCents={setTotalAndRecalculate}
              />
              <SwitchField
                label={t('vehicle.fuel.fullTank')}
                value={isFullTank}
                onChange={setIsFullTank}
              />
              <TextField
                label={t('vehicle.fuel.station')}
                value={station}
                onChangeText={setStation}
              />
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
                  {group ? (
                    <AppText variant='caption' color='muted'>
                      {t('vehicle.records.group')}: {group.group_name}
                    </AppText>
                  ) : (
                    <InlineMessage
                      variant='warning'
                      message={t('vehicle.records.groupRequired')}
                    />
                  )}
                </>
              ) : null}
            </>
          ) : null}
          <TextField
            label={t('vehicle.fuel.notes')}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
          />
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
      <VehicleExpensePicker
        visible={pickerVisible}
        date={date}
        amount={totalCost}
        onClose={() => setPickerVisible(false)}
        onSelect={selectLinkedRecord}
      />
      <ConfirmDialog
        visible={confirmDelete}
        title={t('vehicle.actions.delete')}
        message={t('vehicle.confirm.deleteFuel')}
        confirmLabel={t('vehicle.actions.delete')}
        cancelLabel={t('vehicle.actions.cancel')}
        tone='danger'
        loading={saving}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  form: { gap: 16 },
  footer: { flex: 1, flexDirection: 'row', gap: 8 },
  footerButton: { flex: 1 },
  compareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 2,
  },
});


