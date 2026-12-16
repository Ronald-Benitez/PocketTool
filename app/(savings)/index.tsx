import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';

import AddSaving from '@/src/components/savings/add-savings';
import { SavingMovementDetails } from '@/src/components/savings/SavingMovementDetails';
import { SavingMovementForm } from '@/src/components/savings/SavingMovementForm';
import { SavingsGoalTrophy } from '@/src/components/savings/SavingsGoalTrophy';
import { usePeopleRepository, useSavings } from '@/src/db';
import { mapDatabaseError } from '@/src/db/errors';
import { buildSavingChartSpec } from '@/src/domain/savings/charts';
import { sortSavingMovements } from '@/src/domain/savings/ordering';
import type { SavingMovementView, SavingView } from '@/src/db/repositories/savings';
import { FeatureGate } from '@/src/features';
import { useLanguage } from '@/src/lang/LanguageContext';
import { movementKindKey } from '@/src/components/savings/movementKind';
import { useFormatDate } from '@/src/hooks/useFormatDate';
import useRecordsStore from '@/src/stores/RecordsStore';
import { useGroupRefresh } from '@/src/hooks/useGroupRefresh';
import useSavingsStore from '@/src/stores/SavingsStore';
import { formatMoneyWithSymbol } from '@/src/utils';
import { MoneySourceProvider } from '@/src/ui/money';
import { Button } from '@/src/ui/actions/Button';
import { IconButton } from '@/src/ui/actions/IconButton';
import { InfoHint } from '@/src/ui/overlays/InfoHint';
import { Badge } from '@/src/ui/data-display/Badge';
import { ChartCard } from '@/src/ui/charts';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { ProgressBar } from '@/src/ui/data-display/ProgressBar';
import { SectionCard } from '@/src/ui/data-display/SectionCard';
import { SummaryBlock } from '@/src/ui/data-display/SummaryBlock';
import { EmptyState } from '@/src/ui/feedback/EmptyState';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { SelectField } from '@/src/ui/forms/SelectField';
import { ConfirmDialog } from '@/src/ui/overlays/Dialog';
import { AppText } from '@/src/ui/primitives/AppText';
import { Screen } from '@/src/ui/primitives/Screen';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

const SAVINGS_SCOPE_KEY = 'savingsStatusScope';
const SAVINGS_PINNED_KEY = 'savings';
const SAVINGS_MOVEMENT_ORDER_KEY = 'savingsMovementOrder';

const kindIcon = (kind: string) => {
  if (kind === 'withdrawal') return 'arrow-downward';
  if (kind === 'interest') return 'percent';
  if (kind === 'adjustment') return 'tune';
  return 'arrow-upward';
};

const contributionTone = (status: string) => {
  if (status === 'exceeded' || status === 'met') return 'success' as const;
  if (status === 'not_met') return 'warning' as const;
  return 'neutral' as const;
};

const Index = () => {
  const { t } = useLanguage();
  const { formatDate } = useFormatDate();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const repository = useSavings();
  const router = useRouter();
  const peopleRepository = usePeopleRepository();
  const { group } = useRecordsStore();
  const { refreshGroupData } = useGroupRefresh();
  const { saving, savings, setSaving, setSavings } = useSavingsStore();
  const { savingId: savingIdParam } = useLocalSearchParams<{
    savingId?: string;
  }>();
  const appliedSavingParamRef = useRef<string | null>(null);

  const [view, setView] = useState<SavingView | null>(null);
  const [peopleById, setPeopleById] = useState<Map<number, string>>(new Map());
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [scope, setScope] = useState<'own' | 'global'>('own');
  const [pinnedId, setPinnedId] = useState<number | null>(null);
  const [movementOrder, setMovementOrder] = useState<'asc' | 'desc'>('desc');
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [trophyColor, setTrophyColor] = useState('#C9A227');
  const [refreshKey, setRefreshKey] = useState(0);
  const [movementVisible, setMovementVisible] = useState(false);
  const [detailMovement, setDetailMovement] = useState<SavingMovementView | null>(null);
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [deleteMovementId, setDeleteMovementId] = useState<number | null>(null);

  const refresh = () => {
    setRefreshKey((value) => value + 1);
    if (group?.id) {
      refreshGroupData(group.id).catch((cause) => {
        if (__DEV__) console.warn('[savings] group refresh failed', cause);
      });
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      AsyncStorage.getItem(SAVINGS_SCOPE_KEY).catch(() => null),
      AsyncStorage.getItem(SAVINGS_PINNED_KEY).catch(() => null),
      AsyncStorage.getItem(SAVINGS_MOVEMENT_ORDER_KEY).catch(() => null),
      repository.fetchSettings().catch(() => null),
      peopleRepository.fetchPeople().catch(() => []),
    ]).then(([scopeStored, pinnedStored, orderStored, settings, people]) => {
      if (!active) return;
      if (scopeStored === 'global' || scopeStored === 'own') {
        setScope(scopeStored);
      }
      const parsedPinned = Number(pinnedStored);
      if (pinnedStored && Number.isFinite(parsedPinned)) {
        setPinnedId(parsedPinned);
      }
      if (orderStored === 'asc' || orderStored === 'desc') {
        setMovementOrder(orderStored);
      }
      if (settings?.trophy_color) setTrophyColor(settings.trophy_color);
      setPeopleById(
        new Map(
          people.flatMap((person) =>
            person.id == null ? [] : [[person.id, person.name] as const]
          )
        )
      );
      setPreferencesLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(SAVINGS_SCOPE_KEY, scope).catch(() => {
      // Preferences are optional.
    });
  }, [scope]);

  useEffect(() => {
    AsyncStorage.setItem(SAVINGS_MOVEMENT_ORDER_KEY, movementOrder).catch(() => {
      // Preferences are optional.
    });
  }, [movementOrder]);

  useEffect(() => {
    if (!preferencesLoaded) return;
    let active = true;
    repository
      .fetchSavings({ status: statusFilter })
      .then((rows) => {
        if (!active) return;
        setSavings(rows);
        const current = useSavingsStore.getState().saving;
        const pinned =
          pinnedId != null ? rows.find((row) => row.id === pinnedId) : null;
        const next =
          current?.id && rows.some((row) => row.id === current.id)
            ? rows.find((row) => row.id === current.id) ?? null
            : pinned ?? rows[0] ?? null;
        setSaving(next);
      })
      .catch((cause) => {
        if (!active) return;
        if (__DEV__) console.warn('[savings] list failed', cause);
        const mapped = mapDatabaseError(cause, t('toast.error'));
        showToast({
          message: t(`dbErrors.${mapped.code}` as never),
          type: 'error',
        });
      });
    return () => {
      active = false;
    };
  }, [refreshKey, statusFilter, pinnedId, preferencesLoaded]);

  useEffect(() => {
    if (!savingIdParam || appliedSavingParamRef.current === savingIdParam) {
      return;
    }
    const id = Number(savingIdParam);
    if (!Number.isFinite(id)) return;
    const found = savings.find((item) => item.id === id);
    if (found) {
      setSaving(found);
      appliedSavingParamRef.current = savingIdParam;
      router.setParams({ savingId: undefined } as never);
    }
  }, [savingIdParam, savings, setSaving, router]);

  useEffect(() => {
    if (!saving?.id) {
      setView(null);
      return;
    }
    let active = true;
    repository
      .fetchSavingView(saving.id, { groupId: group?.id, scope })
      .then((next) => {
        if (active) setView(next);
      })
      .catch((cause) => {
        if (!active) return;
        if (__DEV__) console.warn('[savings] view failed', cause);
        const mapped = mapDatabaseError(cause, t('toast.error'));
        showToast({
          message: t(`dbErrors.${mapped.code}` as never),
          type: 'error',
        });
      });
    return () => {
      active = false;
    };
  }, [saving?.id, group?.id, scope, refreshKey]);

  const chart = useMemo(
    () =>
      view
        ? buildSavingChartSpec(
            view.chart,
            {
              total: t('savings.chart.total'),
              own: t('savings.chart.own'),
              shared: t('savings.chart.shared'),
            },
            view.participants.length > 0
          )
        : null,
    [view, t]
  );

  const orderedMovements = useMemo(
    () => sortSavingMovements(view?.movements ?? [], movementOrder),
    [view?.movements, movementOrder]
  );

  const detailPersonName =
    detailMovement?.person_id != null
      ? peopleById.get(detailMovement.person_id) ?? ''
      : t('savings.movement.own');

  useEffect(() => {
    setDetailMovement(null);
  }, [saving?.id]);

  const togglePin = async () => {
    if (!saving?.id) return;
    if (pinnedId === saving.id) {
      await AsyncStorage.removeItem(SAVINGS_PINNED_KEY);
      setPinnedId(null);
    } else {
      await AsyncStorage.setItem(SAVINGS_PINNED_KEY, String(saving.id));
      setPinnedId(saving.id);
    }
  };

  const archive = async () => {
    if (!saving?.id) return;
    try {
      await repository.archiveSaving(saving.id, saving.status !== 'archived');
      showToast({ message: t('savings.toast.updated'), type: 'success' });
      refresh();
    } catch (cause) {
      const mapped = mapDatabaseError(cause, t('toast.error'));
      showToast({ message: t(`dbErrors.${mapped.code}` as never), type: 'error' });
    }
  };

  const removeSaving = async () => {
    if (!saving?.id) return;
    try {
      await repository.deleteSaving(saving.id);
      setSaving(null);
      setDeleteVisible(false);
      showToast({ message: t('toast.deleted'), type: 'success' });
      refresh();
    } catch (cause) {
      const mapped = mapDatabaseError(cause, t('toast.error'));
      showToast({ message: t(`dbErrors.${mapped.code}` as never), type: 'error' });
    }
  };

  const removeMovement = async () => {
    if (!deleteMovementId) return;
    try {
      await repository.deleteMovement(deleteMovementId);
      setDeleteMovementId(null);
      showToast({ message: t('toast.deleted'), type: 'success' });
      refresh();
    } catch (cause) {
      const mapped = mapDatabaseError(cause, t('toast.error'));
      showToast({ message: t(`dbErrors.${mapped.code}` as never), type: 'error' });
    }
  };

  const updateInitialMovementDate = async (date: number) => {
    if (!detailMovement?.id) return;
    try {
      await repository.updateInitialMovementDate(detailMovement.id, date);
      const next = new Date(date);
      setDetailMovement({
        ...detailMovement,
        change_date: date,
        period_year: next.getFullYear(),
        period_month: next.getMonth() + 1,
      });
      showToast({
        message: t('savings.movement.dateUpdated'),
        type: 'success',
      });
      refresh();
    } catch (cause) {
      const mapped = mapDatabaseError(cause, t('toast.error'));
      showToast({
        message: t(`dbErrors.${mapped.code}` as never),
        type: 'error',
      });
      throw cause;
    }
  };

  const statusLabel = (status: string) => {
    if (status === 'exceeded') return t('savings.contribution.exceeded');
    if (status === 'met') return t('savings.contribution.met');
    if (status === 'not_met') return t('savings.contribution.notMet');
    if (status === 'no_base') return t('savings.contribution.noBase');
    return t('savings.contribution.noRule');
  };

  return (
    <>
      <Screen scroll edges={['left', 'right']}>
        <Stack gap='xl'>
          <Row justify='space-between' align='flex-start' gap='md'>
            <Stack gap='xxs' style={{ flex: 1 }}>
              <Row gap='xs' align='center'>
                <AppText variant='title'>{t('savings.title')}</AppText>
                <InfoHint
                  title={t('savings.title')}
                  body={t('savings.subtitle')}
                />
              </Row>
            </Stack>
            {saving ? (
              <AddSaving isEditing onSaved={refresh}>
                <View style={styles.iconButton}>
                  <MaterialIcons name='edit' size={20} color={colors.text} />
                </View>
              </AddSaving>
            ) : null}
            <AddSaving isEditing={false} onSaved={refresh}>
              <View style={styles.iconButton}>
                <MaterialIcons name='add' size={22} color={colors.primary} />
              </View>
            </AddSaving>
          </Row>

          <SelectField<'active' | 'archived' | 'all'>
            label={t('savings.filter')}
            value={statusFilter}
            options={[
              { label: t('savings.active'), value: 'active' },
              { label: t('savings.archived'), value: 'archived' },
              { label: t('savings.all'), value: 'all' },
            ]}
            onChange={setStatusFilter}
          />

          {savings.length === 0 ? (
            <EmptyState
              title={t('savings.empty')}
              icon={<MaterialCommunityIcons name='piggy-bank-outline' size={28} color={colors.textMuted} />}
            />
          ) : (
            <SelectField<number>
              label={t('savings.select')}
              value={saving?.id}
              options={savings.flatMap((item) =>
                item.id === undefined
                  ? []
                  : [{ label: item.saving_name, value: item.id }]
              )}
              onChange={(id) => {
                const next = savings.find((item) => item.id === id);
                if (next) setSaving(next);
              }}
            />
          )}

          <Row gap='xs' wrap>
            {savings.map((item) => {
              const reached =
                (item.target_amount_cents ?? 0) > 0 &&
                item.amount >= (item.target_amount_cents ?? 0);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setSaving(item)}
                  accessibilityRole='button'
                >
                  <Surface
                    variant={saving?.id === item.id ? 'raised' : 'outlined'}
                    padding='sm'
                  >
                    <Row gap='xs' align='center' style={styles.savingChipRow}>
                      {reached ? (
                        <SavingsGoalTrophy color={trophyColor} size={20} />
                      ) : null}
                      {pinnedId === item.id ? (
                        <Ionicons name='pin' size={12} color={colors.primary} />
                      ) : null}
                      <AppText variant='caption' numberOfLines={1}>
                        {item.saving_name}
                      </AppText>
                    </Row>
                  </Surface>
                </Pressable>
              );
            })}
          </Row>

          {view ? (
            <>
              <MoneySourceProvider
                source={{
                  kind: 'saving',
                  id: view.id,
                  name: view.saving_name,
                  scope: 'saving',
                }}
              >
              <SectionCard
                title={view.saving_name}
                subtitle={formatMoneyWithSymbol(view.amount)}
                action={
                  <Row gap='xs'>
                    <IconButton
                      label={pinnedId === view.id ? t('savings.unpin') : t('savings.pin')}
                      variant='surface'
                      selected={pinnedId === view.id}
                      icon={
                        <Ionicons
                          name={pinnedId === view.id ? 'pin' : 'pin-outline'}
                          size={20}
                          color={colors.text}
                        />
                      }
                      onPress={togglePin}
                    />
                    <IconButton
                      label={view.status === 'archived' ? t('savings.restore') : t('savings.archive')}
                      variant='surface'
                      icon={
                        <MaterialCommunityIcons
                          name={view.status === 'archived' ? 'archive-arrow-up-outline' : 'archive-outline'}
                          size={20}
                          color={colors.text}
                        />
                      }
                      onPress={archive}
                    />
                    <IconButton
                      label={t('savings.delete')}
                      variant='surface'
                      icon={<MaterialIcons name='delete-outline' size={20} color={colors.danger} />}
                      onPress={() => setDeleteVisible(true)}
                    />
                  </Row>
                }
              >
                <Stack gap='sm'>
                  {view.goal.reached || view.status === 'archived' ? (
                    <Row gap='sm' align='center' wrap>
                      {view.goal.reached ? (
                        <SavingsGoalTrophy
                          color={trophyColor}
                          size={36}
                          accessibilityLabel={t('savings.goal.reached')}
                        />
                      ) : null}
                      {view.status === 'archived' ? (
                        <Badge label={t('savings.archived')} tone='neutral' size='sm' />
                      ) : null}
                    </Row>
                  ) : null}

                  {view.participants.length > 0 ? (
                    <Row gap='md'>
                      <SummaryBlock
                        label={t('savings.summary.total')}
                        cents={view.snapshot.totalCents}
                        size='md'
                        accentColor={colors.chartPlanned}
                        style={{ flex: 1 }}
                      />
                      <SummaryBlock
                        label={t('savings.summary.own')}
                        cents={view.snapshot.ownCents}
                        size='md'
                        accentColor={colors.primary}
                        style={{ flex: 1 }}
                      />
                      <SummaryBlock
                        label={t('savings.summary.shared')}
                        cents={view.snapshot.sharedCents}
                        size='md'
                        accentColor={colors.textMuted}
                        style={{ flex: 1 }}
                      />
                    </Row>
                  ) : (
                    <SummaryBlock
                      label={t('savings.summary.total')}
                      cents={view.snapshot.totalCents}
                      size='md'
                      accentColor={colors.chartPlanned}
                    />
                  )}
                </Stack>
              </SectionCard>
              </MoneySourceProvider>

              <SectionCard
                title={t('savings.contribution.title')}
                tooltip={{
                  title: t('savings.contribution.title'),
                  body: t('savings.contribution.noRuleHint'),
                }}
                action={
                  view.participants.length > 0 ? (
                    <Row gap='xs'>
                      <Button
                        label={t('savings.scope.own')}
                        size='sm'
                        variant={scope === 'own' ? 'primary' : 'outline'}
                        onPress={() => setScope('own')}
                      />
                      <Button
                        label={t('savings.scope.global')}
                        size='sm'
                        variant={scope === 'global' ? 'primary' : 'outline'}
                        onPress={() => setScope('global')}
                      />
                    </Row>
                  ) : undefined
                }
              >
                <Stack gap='md'>
                  {view.contribution.hasRule ? (
                    <>
                      <Row justify='space-between' gap='sm'>
                        <AppText color='muted'>{t('savings.contribution.suggested')}</AppText>
                        <AppText>{formatMoneyWithSymbol(view.contribution.suggestedCents)}</AppText>
                      </Row>
                      <Row justify='space-between' gap='sm'>
                        <AppText color='muted'>{t('savings.contribution.actual')}</AppText>
                        <AppText>{formatMoneyWithSymbol(view.contribution.actualCents)}</AppText>
                      </Row>
                      <Badge
                        label={statusLabel(view.contribution.status)}
                        tone={contributionTone(view.contribution.status)}
                        size='sm'
                      />
                    </>
                  ) : (
                    <AppText color='muted'>{t('savings.contribution.noRule')}</AppText>
                  )}
                </Stack>
              </SectionCard>

              {view.goal.hasGoal ? (
                <SectionCard title={t('savings.goal.title')}>
                  <Stack gap='sm'>
                    <ProgressBar
                      progress={Math.min(1, view.goal.progressPercent / 100)}
                      valueLabel={`${view.goal.progressPercent.toFixed(0)}%`}
                      tone='goal'
                    />
                    <Row justify='space-between' gap='sm'>
                      <AppText color='muted'>{t('savings.goal.target')}</AppText>
                      <AppText>{formatMoneyWithSymbol(view.goal.targetCents)}</AppText>
                    </Row>
                    <Row justify='space-between' gap='sm'>
                      <AppText color='muted'>{t('savings.goal.remaining')}</AppText>
                      <AppText>{formatMoneyWithSymbol(view.goal.remainingCents)}</AppText>
                    </Row>
                    {view.goal.reached ? (
                      <AppText color='success' weight='600'>{t('savings.goal.reached')}</AppText>
                    ) : (
                      <>
                        {view.goal.actualDate ? (
                          <Row justify='space-between' gap='sm'>
                            <AppText color='muted'>{t('savings.goal.actualProjection')}</AppText>
                            <AppText>{formatDate(view.goal.actualDate)}</AppText>
                          </Row>
                        ) : null}
                        {view.goal.expectedDate ? (
                          <Row justify='space-between' gap='sm'>
                            <AppText color='muted'>{t('savings.goal.expectedProjection')}</AppText>
                            <AppText>{formatDate(view.goal.expectedDate)}</AppText>
                          </Row>
                        ) : null}
                      </>
                    )}
                  </Stack>
                </SectionCard>
              ) : null}

              <FeatureGate feature='charts'>
                <ChartCard
                  chartKey='savings.balance'
                  title={t('savings.chart.title')}
                  spec={chart}
                  height={240}
                  empty={
                    <AppText color='muted'>{t('savings.chart.empty')}</AppText>
                  }
                />
              </FeatureGate>

              <Button
                label={t('savings.movement.add')}
                size='sm'
                onPress={() => setMovementVisible(true)}
              />

              <SectionCard
                title={t('savings.history.title')}
                action={
                  <Row gap='xs'>
                    <Button
                      label={t('savings.history.newest')}
                      size='sm'
                      variant={movementOrder === 'desc' ? 'primary' : 'outline'}
                      onPress={() => setMovementOrder('desc')}
                    />
                    <Button
                      label={t('savings.history.oldest')}
                      size='sm'
                      variant={movementOrder === 'asc' ? 'primary' : 'outline'}
                      onPress={() => setMovementOrder('asc')}
                    />
                  </Row>
                }
                padded={false}
              >
                {orderedMovements.length === 0 ? (
                  <AppText color='muted' style={{ padding: 16 }}>
                    {t('savings.history.empty')}
                  </AppText>
                ) : (
                  orderedMovements.map((movement, index) => {
                    const personName =
                      movement.person_id != null
                        ? peopleById.get(movement.person_id) ?? ''
                        : t('savings.movement.own');
                    return (
                      <ListItem
                        key={movement.id}
                        title={t(movementKindKey(movement.kind) as never)}
                        subtitle={`${formatDate(movement.change_date)} · ${personName}${
                          movement.note ? ` · ${movement.note}` : ''
                        }`}
                        leading={
                          <MaterialIcons
                            name={kindIcon(movement.kind)}
                            size={18}
                            color={
                              movement.kind === 'withdrawal'
                                ? colors.expense
                                : colors.income
                            }
                          />
                        }
                        trailing={
                          <Row gap='xs' align='center'>
                            <Stack gap='xxs' style={{ alignItems: 'flex-end' }}>
                              <AppText>
                                {formatMoneyWithSymbol(movement.amount_cents)}
                              </AppText>
                              <AppText variant='caption' color='muted'>
                                {`${t(
                                  'savings.history.runningBalance'
                                )}: ${formatMoneyWithSymbol(movement.new_amount)}`}
                              </AppText>
                            </Stack>
                            <IconButton
                              label={t('savings.history.delete')}
                              size='sm'
                              variant='ghost'
                              icon={<MaterialIcons name='delete-outline' size={18} color={colors.danger} />}
                              onPress={() => setDeleteMovementId(movement.id ?? null)}
                            />
                          </Row>
                        }
                        onPress={() => setDetailMovement(movement)}
                        showDivider={index < orderedMovements.length - 1}
                      />
                    );
                  })
                )}
              </SectionCard>
            </>
          ) : null}
        </Stack>
      </Screen>

      {view ? (
        <SavingMovementForm
          visible={movementVisible}
          saving={view}
          onClose={() => setMovementVisible(false)}
          onSaved={refresh}
        />
      ) : null}
      <SavingMovementDetails
        visible={detailMovement != null}
        movement={detailMovement}
        personName={detailPersonName}
        onClose={() => setDetailMovement(null)}
        onUpdateInitialDate={updateInitialMovementDate}
      />
      <ConfirmDialog
        visible={deleteVisible}
        title={t('savings.delete')}
        message={t('savings.deleteConfirm')}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        tone='danger'
        onConfirm={removeSaving}
        onCancel={() => setDeleteVisible(false)}
      />
      <ConfirmDialog
        visible={deleteMovementId != null}
        title={t('savings.history.delete')}
        message={t('savings.history.deleteConfirm')}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        tone='danger'
        onConfirm={removeMovement}
        onCancel={() => setDeleteMovementId(null)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savingChipRow: {
    height: 22,
  },
});

export default Index;
