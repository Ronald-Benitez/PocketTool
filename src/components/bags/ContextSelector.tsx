import { Pressable, StyleSheet, View } from 'react-native';
import React, { useEffect, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePathname, useRouter } from 'expo-router';

import { useLanguage } from '@/src/lang/LanguageContext';
import { monthKey } from '@/src/lang/keys';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import {
  useCategories,
  useFixeds,
  useGroups,
  usePaidCredits,
  usePaymentMethods,
  usePersonSettlementsRepository,
  useRecords,
  useTableRepository,
  useBagsRepository,
} from '@/src/db';
import { groupPeriodFromRow } from '@/src/domain/groups/period';
import { isCalendarMonthPeriod } from '@/src/domain/periods/period';
import { formatMoneyWithSymbol, formatPeriodRange } from '@/src/utils';
import useRecordsStore from '@/src/stores/RecordsStore';
import useBagsStore from '@/src/stores/BagsStore';
import { useDataStore } from '@/src/stores';
import { useConfigs } from '@/src/hooks/useConfigs';
import type { Group } from '@/src/interfaces/schema';
import type { BagSummary } from '@/src/db';
import AddGroup from '@/src/components/groups/add-group';
import { BagForm } from './BagForm';
import { Button } from '@/src/ui/actions/Button';
import { SwipeAction } from '@/src/ui/actions/SwipeAction';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { Modal } from '@/src/ui/overlays/Modal';
import { TextField } from '@/src/ui/forms/TextField';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

let catalogBootstrapPromise: Promise<void> | null = null;

type SelectorScope = 'group' | 'bag';

type ContextSelectorProps = {
  compact?: boolean;
  defaultScope?: SelectorScope;
};

export const ContextSelector = ({
  compact = false,
  defaultScope = 'group',
}: ContextSelectorProps) => {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [scope, setScope] = useState<SelectorScope>(defaultScope);
  const [year, setYear] = useState(
    (useRecordsStore.getState().group?.year ?? new Date().getFullYear()).toString()
  );
  const [groups, setGroups] = useState<Group[]>([]);
  const [summaries, setSummaries] = useState<BagSummary[]>([]);
  const [openUpdate, setOpenUpdate] = useState(false);
  const [editTarget, setEditTarget] = useState<Group | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [bagForm, setBagForm] = useState<{
    visible: boolean;
    mode: 'create' | 'edit';
    bagId: number | null;
    name: string;
  }>({ visible: false, mode: 'create', bagId: null, name: '' });

  const { group, setGroup, setGroups: setStoreGroups, setRecords, setPaidCredits, setSettlements } =
    useRecordsStore();
  const { activeBagId, setActiveBag, refreshKey } = useBagsStore();
  const groupsRepository = useGroups();
  const { fetchCategories } = useCategories();
  const recordTypesRepository = useTableRepository('RecordTypes');
  const paymentTypesRepository = useTableRepository('PaymentTypes');
  const { fetchByGroup: fetchPaidCreditsByGroup } = usePaidCredits();
  const { fetchFixeds } = useFixeds();
  const { fetchPaymentMethods } = usePaymentMethods();
  const { fetchRecords } = useRecords();
  const settlementsRepository = usePersonSettlementsRepository();
  const bagsRepository = useBagsRepository();
  const { loadConfigs } = useConfigs();
  const { setCategories, setPaymentMethods, setRecordTypes, setPaymentTypes, setFixeds } =
    useDataStore();

  useEffect(() => {
    if (catalogBootstrapPromise) return;
    catalogBootstrapPromise = (async () => {
      const [categories, payments, recordTypes, paymentTypes, fixeds] =
        await Promise.all([
          fetchCategories(),
          fetchPaymentMethods(),
          recordTypesRepository.fetchAll(),
          paymentTypesRepository.fetchAll(),
          fetchFixeds(),
        ]);
      setCategories(categories);
      setPaymentMethods(payments);
      setRecordTypes(recordTypes);
      setPaymentTypes(paymentTypes);
      setFixeds(fixeds ?? []);
      await loadConfigs(recordTypes);
    })().catch(() => {
      catalogBootstrapPromise = null;
    });
  }, []);

  const loadGroups = async () => {
    if (year.length !== 4) return;
    const rows = await groupsRepository.fetchGroupsByYear(year);
    setGroups(rows);
    setStoreGroups(rows);
  };

  const loadBags = async () => {
    const rows = await bagsRepository.fetchBagSummaries();
    setSummaries(rows);
    if (useBagsStore.getState().activeBagId == null && rows.length > 0) {
      setActiveBag(rows[rows.length - 1].id ?? null);
    }
  };

  useEffect(() => {
    if (!visible) return;
    setScope(defaultScope);
    void loadGroups();
    void loadBags();
  }, [visible, defaultScope, year]);

  useEffect(() => {
    void loadBags();
  }, [activeBagId, refreshKey]);

  useEffect(() => {
    if (!visible) return;
    void loadGroups();
  }, [year]);

  useEffect(() => {
    if (group?.year && String(group.year) !== year) {
      setYear(String(group.year));
    }
  }, [group?.year]);

  const periodLabel = (item: Group) => {
    const period = groupPeriodFromRow(item);
    return isCalendarMonthPeriod(period)
      ? `${t(monthKey(Number(item.month)))} ${item.year}`
      : formatPeriodRange(period, language);
  };

  const selectGroup = async (item: Group) => {
    if (item.id == null) return;
    await applyGroup(item);
    setVisible(false);
    if (pathname.includes('bags')) router.push('/');
  };

  const applyGroup = async (item: Group) => {
    if (item.id == null) return;
    setGroup(item);
    await AsyncStorage.setItem('group', String(item.id));
    const [records, paidCredits, settlements] = await Promise.all([
      fetchRecords(item.id),
      fetchPaidCreditsByGroup(item.id),
      settlementsRepository.fetchByGroup(item.id),
    ]);
    setRecords(records ?? []);
    setPaidCredits(paidCredits);
    setSettlements(settlements);
  };

  useEffect(() => {
    let active = true;
    const restore = async () => {
      if (useRecordsStore.getState().group?.id) return;
      const pinned = await AsyncStorage.getItem('group');
      const found = pinned
        ? await groupsRepository.fetchGroupsById(Number(pinned))
        : await groupsRepository.fetchLastGroup();
      if (!active || !found) return;
      await applyGroup(found);
    };
    void restore();
    return () => {
      active = false;
    };
  }, []);

  const selectBag = async (item: BagSummary) => {
    if (item.id == null) return;
    setActiveBag(item.id);
    await AsyncStorage.setItem('bag', String(item.id));
    setVisible(false);
    if (!pathname.includes('bags')) router.push('/(bags)');
  };

  const deleteBag = async (item: BagSummary) => {
    if (item.id == null) return;
    try {
      await bagsRepository.deleteBag(item.id);
      if (activeBagId === item.id) setActiveBag(null);
      await loadBags();
      showToast({ message: t('bags.toast.bagDeleted'), type: 'success' });
    } catch {
      showToast({ message: t('bags.toast.error'), type: 'error' });
    }
  };

  const activeBag = summaries.find((item) => item.id === activeBagId) ?? null;
  const groupLabel = group?.group_name ?? t('group.select-group');
  const bagLabel = activeBag?.bag_name ?? t('bags.selectorTitle');
  const isBagScope = defaultScope === 'bag';

  const pill = isBagScope
    ? {
        icon: 'inventory-2' as const,
        name: bagLabel,
        meta: t(
          (activeBag?.itemCount ?? 0) === 1 ? 'bags.countOne' : 'bags.countOther',
          { count: activeBag?.itemCount ?? 0 }
        ),
      }
    : {
        icon: 'folder-open' as const,
        name: groupLabel,
        meta: group ? periodLabel(group) : '',
      };

  return (
    <>
      <Pressable
        onPress={() => setVisible(true)}
        style={[
          styles.compactTrigger,
          { backgroundColor: colors.chipBg, borderColor: colors.border },
          compact ? undefined : { width: 250 },
        ]}
        accessibilityRole='button'
        accessibilityLabel={t(isBagScope ? 'bags.selectorTitle' : 'group.select-group')}
      >
        <MaterialIcons name={pill.icon} size={16} color={colors.primary} />
        <View style={styles.compactText}>
          <AppText variant='caption' numberOfLines={1}>
            {pill.name}
          </AppText>
          {pill.meta ? (
            <AppText variant='caption' color='muted' numberOfLines={1}>
              {pill.meta}
            </AppText>
          ) : null}
        </View>
        <MaterialIcons name='expand-more' size={18} color={colors.textMuted} />
      </Pressable>

      <Modal
        visible={visible}
        onClose={() => setVisible(false)}
        title={scope === 'bag' ? t('bags.selectorTitle') : t('group.select-group')}
        closeLabel={t('cancel')}
        placement='bottom'
        scrollable
      >
        <Stack gap='md'>
          <Row gap='sm'>
            <Button
              label={t('bags.switchGroup')}
              variant={scope === 'group' ? 'primary' : 'outline'}
              onPress={() => setScope('group')}
              style={styles.tabButton}
            />
            <Button
              label={t('bags.switchBag')}
              variant={scope === 'bag' ? 'primary' : 'outline'}
              onPress={() => setScope('bag')}
              style={styles.tabButton}
            />
          </Row>

          {scope === 'group' ? (
            <Stack gap='sm'>
              <Stack gap='xs'>
                <AppText variant='caption' color='muted'>
                  {t('year')}
                </AppText>
                <Row gap='sm' align='center'>
                  <View style={styles.yearField}>
                    <TextField
                      value={year}
                      onChangeText={setYear}
                      maxLength={4}
                      keyboardType='numeric'
                    />
                  </View>
                  <Button
                    label={t('group.add')}
                    variant='outline'
                    onPress={() => setOpenCreate(true)}
                  />
                </Row>
              </Stack>
              {groups.length === 0 ? (
                <AppText color='muted'>{t('group.currentExists')}</AppText>
              ) : (
                groups.map((item) => (
                  <SwipeAction
                    key={item.id}
                    handleDelete={async () => {
                      if (item.id == null) return;
                      await groupsRepository.deleteGroup(item.id);
                      await loadGroups();
                    }}
                    handleUpdate={() => {
                      setEditTarget(item);
                      setOpenUpdate(true);
                    }}
                  >
                    <ListItem
                      title={item.group_name}
                      subtitle={periodLabel(item)}
                      selected={item.id === group?.id}
                      onPress={() => void selectGroup(item)}
                      trailing={
                        item.id === group?.id ? (
                          <MaterialIcons name='check' size={20} color={colors.primary} />
                        ) : undefined
                      }
                      showDivider
                    />
                  </SwipeAction>
                ))
              )}
            </Stack>
          ) : (
            <Stack gap='sm'>
              <AppText variant='caption' color='muted'>
                {t('bags.selectorSubtitle')}
              </AppText>
              {summaries.length === 0 ? (
                <AppText color='muted'>{t('bags.emptyBody')}</AppText>
              ) : (
                summaries.map((item) => (
                  <SwipeAction
                    key={item.id}
                    handleDelete={() => void deleteBag(item)}
                    deleteContent={
                      <AppText>
                        {t('bags.deleteMessage', {
                          name: item.bag_name,
                          count: item.itemCount,
                        })}
                      </AppText>
                    }
                    handleUpdate={() =>
                      setBagForm({
                        visible: true,
                        mode: 'edit',
                        bagId: item.id ?? null,
                        name: item.bag_name,
                      })
                    }
                  >
                    <ListItem
                      title={item.bag_name}
                      subtitle={`${t(
                        item.itemCount === 1 ? 'bags.countOne' : 'bags.countOther',
                        { count: item.itemCount }
                      )} · ${formatMoneyWithSymbol(item.totalCents)}`}
                      selected={item.id === activeBagId}
                      onPress={() => void selectBag(item)}
                      trailing={
                        item.id === activeBagId ? (
                          <MaterialIcons
                            name='check-circle'
                            size={20}
                            color={colors.primary}
                          />
                        ) : (
                          <MaterialIcons
                            name='chevron-right'
                            size={20}
                            color={colors.textMuted}
                          />
                        )
                      }
                      showDivider
                    />
                  </SwipeAction>
                ))
              )}
              <Row gap='sm' align='center'>
                <Button
                  label={t('bags.seeAll')}
                  variant='ghost'
                  onPress={() => {
                    setVisible(false);
                    if (!pathname.includes('bags')) router.push('/(bags)');
                  }}
                  style={styles.flexButton}
                />
              </Row>
              <Button
                label={t('bags.newBag')}
                onPress={() =>
                  setBagForm({
                    visible: true,
                    mode: 'create',
                    bagId: null,
                    name: '',
                  })
                }
              />
            </Stack>
          )}
        </Stack>
      </Modal>

      <AddGroup
        openUpdate={openUpdate}
        mode='edit'
        editTarget={editTarget}
        onClose={() => {
          setOpenUpdate(false);
          setEditTarget(null);
        }}
        onSaved={async () => {
          await loadGroups();
        }}
      />
      <AddGroup
        open={openCreate}
        mode='create'
        onClose={() => setOpenCreate(false)}
        onSaved={async (created) => {
          setOpenCreate(false);
          setYear(String(created.year));
          await loadGroups();
          await selectGroup(created);
        }}
      />
      <BagForm
        visible={bagForm.visible}
        mode={bagForm.mode}
        bagId={bagForm.bagId}
        initialName={bagForm.name}
        onClose={() => setBagForm((current) => ({ ...current, visible: false }))}
        onSaved={async (id) => {
          await loadBags();
          setActiveBag(id);
        }}
      />
    </>
  );
};

const styles = StyleSheet.create({
  compactTrigger: {
    minHeight: 40,
    maxWidth: 190,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compactText: {
    flexShrink: 1,
    flexGrow: 1,
  },
  tabButton: {
    flex: 1,
  },
  yearField: {
    flex: 1,
  },
  flexButton: {
    flex: 1,
  },
});
