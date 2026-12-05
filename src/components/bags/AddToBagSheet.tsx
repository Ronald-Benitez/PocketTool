import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useBagsRepository } from '@/src/db';
import type { BagSummary } from '@/src/db';
import { useFormatDate } from '@/src/hooks/useFormatDate';
import type { TranslationKey } from '@/src/lang/messages';
import { useLanguage } from '@/src/lang/LanguageContext';
import useBagsStore from '@/src/stores/BagsStore';
import { formatMoneyWithSymbol } from '@/src/utils';
import type { MoneyMatch } from '@/src/utils/moneyText';
import { Button } from '@/src/ui/actions/Button';
import { FormErrorSummary } from '@/src/ui/forms/FormErrorSummary';
import { MoneyField } from '@/src/ui/forms/MoneyField';
import { SelectField } from '@/src/ui/forms/SelectField';
import { TextField } from '@/src/ui/forms/TextField';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { Modal } from '@/src/ui/overlays/Modal';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { MoneyCaptureDisabled, type MoneySource } from '@/src/ui/money';

export type AddToBagSheetProps = {
  visible: boolean;
  matches: MoneyMatch[];
  source: MoneySource | null;
  onClose: () => void;
};

export const AddToBagSheet = ({
  visible,
  matches,
  source,
  onClose,
}: AddToBagSheetProps) => {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { formatDate } = useFormatDate();
  const { showToast } = useToast();
  const repository = useBagsRepository();
  const { setActiveBag, refresh } = useBagsStore();
  const [summaries, setSummaries] = useState<BagSummary[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [amountCents, setAmountCents] = useState(0);
  const [direction, setDirection] = useState<'add' | 'subtract'>('add');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [bagId, setBagId] = useState<number | null>(null);
  const [creatingBag, setCreatingBag] = useState(false);
  const [newBagName, setNewBagName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    repository
      .fetchBagSummaries()
      .then((rows) => {
        if (!active) return;
        setSummaries(rows);
        const current = useBagsStore.getState().activeBagId;
        const next =
          current != null && rows.some((row) => row.id === current)
            ? current
            : rows[rows.length - 1]?.id ?? null;
        setBagId(next);
        setCreatingBag(rows.length === 0);
      })
      .catch(() => {
        if (active) setCreatingBag(true);
      });
    return () => {
      active = false;
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const match = matches[0];
    setSelectedIndex(0);
    setAmountCents(match?.cents ?? 0);
    setDirection(match?.sign === -1 ? 'subtract' : 'add');
    const sourceLabel = t(
      `bags.sourceKinds.${source?.kind ?? 'unknown'}` as TranslationKey
    );
    setName(source?.name?.trim() || t('bags.defaultName'));
    const dateLabel = source?.date ? formatDate(source.date) : '';
    const contextKey = source?.scope
      ? (`bags.context.${
          source.scope === 'record' && !source.groupName
            ? 'recordNoGroup'
            : source.scope
        }` as TranslationKey)
      : null;
    const context = contextKey
      ? t(contextKey, {
          name: source?.name ?? '',
          group: source?.groupName ?? '',
        })
      : '';
    const fallback = source?.name ? `${sourceLabel} «${source.name}»` : '';
    setDescription([context || fallback, dateLabel].filter(Boolean).join(' · '));
    setNewBagName('');
    setError(null);
    setSaving(false);
  }, [visible, matches, source, t, formatDate]);

  const bagOptions = useMemo(
    () =>
      summaries.flatMap((bag) =>
        bag.id == null ? [] : [{ label: bag.bag_name, value: bag.id }]
      ),
    [summaries]
  );

  const pickMatch = (index: number) => {
    const match = matches[index];
    if (!match) return;
    setSelectedIndex(index);
    setAmountCents(match.cents);
    setDirection(match.sign === -1 ? 'subtract' : 'add');
  };

  const save = async () => {
    if (amountCents <= 0) {
      setError(t('bags.amount'));
      return;
    }
    if (!name.trim()) {
      setError(t('bags.valueName'));
      return;
    }
    if (creatingBag && !newBagName.trim()) {
      setError(t('bags.name'));
      return;
    }

    setSaving(true);
    setError(null);
    try {
      let targetBagId = bagId;
      if (creatingBag || targetBagId == null) {
        targetBagId = await repository.addBag({
          bag_name: newBagName.trim() || t('bags.title'),
        });
      }
      await repository.addItem({
        bag_id: targetBagId,
        item_name: name.trim(),
        description: description.trim() || null,
        amount_cents: amountCents,
        direction,
        source_kind: source?.kind ?? 'manual',
        source_id: source?.id ?? null,
        source_name: source?.name ?? null,
        source_date: source?.date ?? null,
      });
      setActiveBag(targetBagId);
      await AsyncStorage.setItem('bag', String(targetBagId));
      refresh();
      showToast({ message: t('bags.toast.valueAdded'), type: 'success' });
      onClose();
    } catch {
      showToast({ message: t('bags.toast.error'), type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <MoneyCaptureDisabled>
      <Modal
      visible={visible}
      onClose={onClose}
      title={t('bags.captureTitle')}
      closeLabel={t('cancel')}
      placement='bottom'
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
            label={t('save')}
            onPress={save}
            loading={saving}
            style={styles.footerButton}
          />
        </View>
      }
    >
      <Stack gap='md'>
        <FormErrorSummary errors={error ? [error] : []} />

        <Surface variant='muted' padding='md'>
          <Stack gap='xs'>
            <AppText variant='caption' color='muted'>
              {matches.length > 1
                ? t('bags.multipleAmounts', { count: matches.length })
                : t('bags.detectedAmount')}
            </AppText>
            <AppText variant='title'>
              {direction === 'add' ? '' : '−'}
              {formatMoneyWithSymbol(amountCents)}
            </AppText>
            {description ? (
              <AppText variant='caption' color='muted'>
                {description}
              </AppText>
            ) : null}
          </Stack>
        </Surface>

        {matches.length > 1 ? (
          <Row gap='sm' wrap>
            {matches.map((match, index) => {
              const active = index === selectedIndex;
              return (
                <Pressable
                  key={`${match.index}-${match.cents}`}
                  onPress={() => pickMatch(index)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <AppText
                    variant='caption'
                    style={{ color: active ? colors.onPrimary : colors.text }}
                  >
                    {match.sign === -1 ? '−' : ''}
                    {formatMoneyWithSymbol(match.cents)}
                  </AppText>
                </Pressable>
              );
            })}
          </Row>
        ) : null}

        <MoneyField
          label={t('bags.amount')}
          value={amountCents}
          onChangeCents={(value) => setAmountCents(Math.abs(value))}
        />

        <TextField
          label={t('bags.valueName')}
          value={name}
          onChangeText={setName}
          placeholder={t('bags.valueNamePlaceholder')}
        />
        <TextField
          label={t('bags.description')}
          value={description}
          onChangeText={setDescription}
          placeholder={t('bags.descriptionPlaceholder')}
          multiline
          inputStyle={styles.descriptionInput}
        />

        <Stack gap='xs'>
          <AppText variant='caption' color='muted'>
            {t('bags.operation')}
          </AppText>
          <Row gap='sm'>
            <Button
              label={t('bags.addOp')}
              variant={direction === 'add' ? 'primary' : 'outline'}
              onPress={() => setDirection('add')}
              style={styles.flexButton}
            />
            <Button
              label={t('bags.subtractOp')}
              variant={direction === 'subtract' ? 'primary' : 'outline'}
              onPress={() => setDirection('subtract')}
              style={styles.flexButton}
            />
          </Row>
        </Stack>

        {!creatingBag && bagOptions.length > 0 ? (
          <Stack gap='xs'>
            <SelectField<number>
              label={t('bags.selectorTitle')}
              value={bagId}
              options={bagOptions}
              onChange={(value) => setBagId(value)}
              title={t('bags.selectorTitle')}
              placeholder={t('bags.selectorTitle')}
              closeLabel={t('cancel')}
            />
            <Button
              label={t('bags.newBag')}
              variant='ghost'
              onPress={() => setCreatingBag(true)}
            />
          </Stack>
        ) : (
          <Stack gap='xs'>
            <TextField
              label={t('bags.name')}
              value={newBagName}
              onChangeText={setNewBagName}
              placeholder={t('bags.namePlaceholder')}
            />
            {bagOptions.length > 0 ? (
              <Button
                label={t('bags.selectorTitle')}
                variant='ghost'
                onPress={() => setCreatingBag(false)}
              />
            ) : null}
          </Stack>
        )}

        <AppText variant='caption' color='muted'>
          {t('bags.copyHint')}
        </AppText>
      </Stack>
    </Modal>
    </MoneyCaptureDisabled>
  );
};

const styles = StyleSheet.create({
  footer: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
  footerButton: {
    flex: 1,
  },
  flexButton: {
    flex: 1,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  descriptionInput: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
});
