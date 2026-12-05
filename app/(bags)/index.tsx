import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useBagsRepository } from '@/src/db';
import type { BagDetail, BagSummary } from '@/src/db';
import type { BagItem } from '@/src/interfaces/schema';
import { signedBagAmountCents } from '@/src/domain/bags/totals';
import { useLanguage } from '@/src/lang/LanguageContext';
import useBagsStore from '@/src/stores/BagsStore';
import { BagForm } from '@/src/components/bags/BagForm';
import { BagItemForm } from '@/src/components/bags/BagItemForm';
import { Button } from '@/src/ui/actions/Button';
import { IconButton } from '@/src/ui/actions/IconButton';
import { SwipeAction } from '@/src/ui/actions/SwipeAction';
import { FinanceValue } from '@/src/ui/data-display/FinanceValue';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { EmptyState } from '@/src/ui/feedback/EmptyState';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { LoadingState } from '@/src/ui/feedback/LoadingState';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { MoneyCaptureDisabled } from '@/src/ui/money';
import { AppText } from '@/src/ui/primitives/AppText';
import { Screen } from '@/src/ui/primitives/Screen';
import { Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

type BagFormState = {
  visible: boolean;
  mode: 'create' | 'edit';
  bagId: number | null;
  name: string;
};

const Index = () => {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const repository = useBagsRepository();
  const {
    activeBagId,
    detailBagId,
    refreshKey,
    setActiveBag,
    openBag,
    closeDetail,
    refresh,
  } = useBagsStore();

  const [summaries, setSummaries] = useState<BagSummary[]>([]);
  const [detail, setDetail] = useState<BagDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [bagForm, setBagForm] = useState<BagFormState>({
    visible: false,
    mode: 'create',
    bagId: null,
    name: '',
  });
  const [itemForm, setItemForm] = useState<{
    visible: boolean;
    item: BagItem | null;
  }>({ visible: false, item: null });

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      const rows = await repository.fetchBagSummaries();
      setSummaries(rows);
      const stored = await AsyncStorage.getItem('bag');
      const storedId = stored ? Number(stored) : null;
      const current = useBagsStore.getState().activeBagId;
      let next =
        current != null && rows.some((row) => row.id === current)
          ? current
          : storedId != null && rows.some((row) => row.id === storedId)
            ? storedId
            : rows[rows.length - 1]?.id ?? null;
      setActiveBag(next);
      if (next != null) await AsyncStorage.setItem('bag', String(next));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [refreshKey]);

  useEffect(() => {
    if (detailBagId == null) {
      setDetail(null);
      return;
    }
    let active = true;
    repository
      .fetchBagDetail(detailBagId)
      .then((value) => {
        if (!active) return;
        if (!value) {
          closeDetail();
          return;
        }
        setDetail(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [detailBagId, refreshKey]);

  const deleteBag = async (bag: BagSummary) => {
    if (bag.id == null) return;
    try {
      await repository.deleteBag(bag.id);
      if (activeBagId === bag.id) {
        setActiveBag(null);
        await AsyncStorage.removeItem('bag');
      }
      refresh();
      showToast({ message: t('bags.toast.bagDeleted'), type: 'success' });
    } catch {
      showToast({ message: t('bags.toast.error'), type: 'error' });
    }
  };

  const deleteItem = async (item: BagItem) => {
    if (item.id == null) return;
    try {
      await repository.deleteItem(item.id);
      refresh();
      showToast({ message: t('bags.toast.valueDeleted'), type: 'success' });
    } catch {
      showToast({ message: t('bags.toast.error'), type: 'error' });
    }
  };

  const listView = (
    <Stack gap='lg'>
      <Stack gap='xs'>
        <AppText variant='title'>{t('bags.title')}</AppText>
        <AppText color='muted'>{t('bags.subtitle')}</AppText>
      </Stack>

      <Button
        label={t('bags.add')}
        onPress={() =>
          setBagForm({ visible: true, mode: 'create', bagId: null, name: '' })
        }
      />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <InlineMessage variant='error' message={t('bags.toast.error')} />
      ) : summaries.length === 0 ? (
        <EmptyState
          title={t('bags.emptyTitle')}
          description={t('bags.emptyBody')}
          icon={
            <MaterialIcons
              name='inventory-2'
              size={28}
              color={colors.textMuted}
            />
          }
        />
      ) : (
        <Surface variant='outlined' padding='none'>
          {summaries.map((bag, index) => (
            <SwipeAction
              key={bag.id}
              handleDelete={() => void deleteBag(bag)}
              deleteContent={
                <AppText>
                  {t('bags.deleteMessage', {
                    name: bag.bag_name,
                    count: bag.itemCount,
                  })}
                </AppText>
              }
              handleUpdate={() =>
                setBagForm({
                  visible: true,
                  mode: 'edit',
                  bagId: bag.id ?? null,
                  name: bag.bag_name,
                })
              }
            >
              <ListItem
                title={bag.bag_name}
                subtitle={`${t(
                  bag.itemCount === 1 ? 'bags.countOne' : 'bags.countOther',
                  { count: bag.itemCount }
                )}${bag.id === activeBagId ? ` · ${t('bags.active')}` : ''}`}
                trailing={
                  <FinanceValue cents={bag.totalCents} signed size='md' />
                }
                onPress={() => bag.id != null && openBag(bag.id)}
                showDivider={index < summaries.length - 1}
              />
            </SwipeAction>
          ))}
        </Surface>
      )}
    </Stack>
  );

  const detailView = detail ? (
    <Stack gap='lg'>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton
          label={t('cancel')}
          variant='ghost'
          icon={
            <MaterialIcons
              name='arrow-back'
              size={22}
              color={colors.text}
            />
          }
          onPress={closeDetail}
        />
        <AppText variant='title'>{detail.bag.bag_name}</AppText>
      </View>

      <Surface variant='outlined' padding='lg'>
        <Stack gap='xs'>
          <AppText variant='caption' color='muted'>
            {t('bags.total')}
          </AppText>
          <FinanceValue cents={detail.totalCents} signed size='xl' />
          <AppText variant='caption' color='muted'>
            {t('bags.copyHint')}
          </AppText>
        </Stack>
      </Surface>

      <Button
        label={t('bags.addValue')}
        onPress={() => setItemForm({ visible: true, item: null })}
      />

      {detail.items.length === 0 ? (
        <EmptyState
          title={t('bags.noValuesTitle')}
          description={t('bags.noValuesBody')}
          icon={
            <MaterialIcons
              name='receipt-long'
              size={28}
              color={colors.textMuted}
            />
          }
        />
      ) : (
        <Surface variant='outlined' padding='none'>
          {detail.items.map((item, index) => (
            <SwipeAction
              key={item.id}
              handleDelete={() => void deleteItem(item)}
              handleUpdate={() => setItemForm({ visible: true, item })}
            >
              <ListItem
                title={item.item_name}
                subtitle={item.description ?? undefined}
                trailing={
                  <FinanceValue
                    cents={signedBagAmountCents(item)}
                    signed
                    size='md'
                  />
                }
                onPress={() => setItemForm({ visible: true, item })}
                showDivider={index < detail.items.length - 1}
              />
            </SwipeAction>
          ))}
        </Surface>
      )}
    </Stack>
  ) : (
    <LoadingState />
  );

  return (
    <Screen scroll edges={['left', 'right']}>
      <MoneyCaptureDisabled>
        {detailBagId != null ? detailView : listView}
      </MoneyCaptureDisabled>

      <BagForm
        visible={bagForm.visible}
        mode={bagForm.mode}
        bagId={bagForm.bagId}
        initialName={bagForm.name}
        onClose={() => setBagForm((current) => ({ ...current, visible: false }))}
        onSaved={async (id) => {
          setActiveBag(id);
          await AsyncStorage.setItem('bag', String(id));
          refresh();
        }}
      />
      <BagItemForm
        visible={itemForm.visible}
        bagId={detail?.bag.id ?? detailBagId ?? 0}
        item={itemForm.item}
        onClose={() => setItemForm({ visible: false, item: null })}
        onSaved={refresh}
      />
    </Screen>
  );
};

export default Index;
