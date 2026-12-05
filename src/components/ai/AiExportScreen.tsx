import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from 'expo-router';

import {
  useBagsRepository,
  useFinancingsRepository,
  useFixedsRepository,
  useGroupsRepository,
  usePeopleRepository,
  useSavingsRepository,
  useShoppingListsRepository,
  useVehiclesRepository,
} from '@/src/db';
import type { BagSummary } from '@/src/db/repositories/bags';
import type { ShoppingListView } from '@/src/db/repositories/shoppingLists';
import { useAiExport } from '@/src/db/ai/export';
import { getAiBlocks } from '@/src/domain/ai/blocks';
import {
  createAiEnvelope,
  emptyAiContext,
} from '@/src/domain/ai/contract';
import { buildSystemPrompt } from '@/src/domain/ai/prompts/system';
import { buildTaskPrompt, getAiTasks } from '@/src/domain/ai/prompts/tasks';
import type {
  AiBlockCategory,
  AiBlockId,
  AiData,
  AiTaskId,
} from '@/src/domain/ai/types';
import type { AiExportResult } from '@/src/db/ai/export';
import { useFeatures } from '@/src/features/store';
import type {
  FinancingWithRelations,
  FixedView,
  Group,
  Person,
  Saving,
  Vehicle,
} from '@/src/interfaces/schema';
import { useLanguage, type TranslationKey } from '@/src/lang/LanguageContext';
import { Button } from '@/src/ui/actions/Button';
import { LinkButton } from '@/src/ui/actions/LinkButton';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { SectionCard } from '@/src/ui/data-display/SectionCard';
import { EmptyState } from '@/src/ui/feedback/EmptyState';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { LoadingState } from '@/src/ui/feedback/LoadingState';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { MultiSelectField } from '@/src/ui/forms/MultiSelectField';
import { SelectField } from '@/src/ui/forms/SelectField';
import { SwitchField } from '@/src/ui/forms/SwitchField';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { Screen } from '@/src/ui/primitives/Screen';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { buildAiExportFileName } from '@/src/utils/aiFileNames';
import {
  copyText,
  saveTextToDevice,
  shareTextFile,
} from '@/src/utils/shareText';

import { AiGroupSelector } from './AiGroupSelector';
import { AiResponsibilityNotice } from './AiResponsibilityNotice';
import {
  aiBlockDescriptionKey,
  aiBlockLabelKey,
  buildAiTemplateData,
  defaultAiBlocks,
  parseBlocksParam,
  parseGroupRefs,
  sumAiStats,
  usesGroupScope,
  zeroAiStats,
  type AiExportFormat,
} from './helpers';

const BLOCK_CATEGORIES: AiBlockCategory[] = [
  'essential',
  'planning',
  'movements',
  'tools',
];

const formatSize = (bytes: number): string =>
  bytes >= 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`;

type ExportPayload = {
  text: string;
  fileName: string;
  mimeType: string;
};

type ActionKind = 'share' | 'save' | 'copy' | null;

export const AiExportScreen = () => {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const router = useRouter();
  const params = useLocalSearchParams() as {
    blocks?: string | string[];
    groups?: string | string[];
  };
  const enabled = useFeatures((state) => state.enabled);
  const { exportData } = useAiExport();
  const groupsRepository = useGroupsRepository();
  const savingsRepository = useSavingsRepository();
  const peopleRepository = usePeopleRepository();
  const shoppingRepository = useShoppingListsRepository();
  const fixedsRepository = useFixedsRepository();
  const financingsRepository = useFinancingsRepository();
  const vehiclesRepository = useVehiclesRepository();
  const bagsRepository = useBagsRepository();
  const repositoriesRef = useRef({
    groups: groupsRepository,
    savings: savingsRepository,
    people: peopleRepository,
    shopping: shoppingRepository,
    fixeds: fixedsRepository,
    financings: financingsRepository,
    vehicles: vehiclesRepository,
    bags: bagsRepository,
  });
  repositoriesRef.current = {
    groups: groupsRepository,
    savings: savingsRepository,
    people: peopleRepository,
    shopping: shoppingRepository,
    fixeds: fixedsRepository,
    financings: financingsRepository,
    vehicles: vehiclesRepository,
    bags: bagsRepository,
  };

  const availableBlocks = useMemo(() => getAiBlocks(enabled), [enabled]);
  const availableIds = useMemo(
    () => new Set(availableBlocks.map((block) => block.id)),
    [availableBlocks]
  );
  const tasks = useMemo(() => getAiTasks(enabled), [enabled]);

  const [groups, setGroups] = useState<Group[]>([]);
  const [savings, setSavings] = useState<Saving[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [shoppingLists, setShoppingLists] = useState<ShoppingListView[]>([]);
  const [fixeds, setFixeds] = useState<FixedView[]>([]);
  const [financings, setFinancings] = useState<FinancingWithRelations[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [bags, setBags] = useState<BagSummary[]>([]);
  const [selectedBlocks, setSelectedBlocks] = useState<AiBlockId[]>(() => {
    const fromParams = parseBlocksParam(params.blocks, enabled);
    return fromParams.length > 0
      ? fromParams
      : defaultAiBlocks(enabled);
  });
  const [selectedGroups, setSelectedGroups] = useState<number[]>(() =>
    parseGroupRefs(params.groups)
  );
  const [selectedSavings, setSelectedSavings] = useState<number[]>([]);
  const [selectedPeople, setSelectedPeople] = useState<number[]>([]);
  const [selectedShopping, setSelectedShopping] = useState<number[]>([]);
  const [selectedFixeds, setSelectedFixeds] = useState<number[]>([]);
  const [selectedFinancings, setSelectedFinancings] = useState<number[]>([]);
  const [selectedVehicles, setSelectedVehicles] = useState<number[]>([]);
  const [selectedBags, setSelectedBags] = useState<number[]>([]);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [includeContext, setIncludeContext] = useState(true);
  const [format, setFormat] = useState<AiExportFormat>('json');
  const [taskId, setTaskId] = useState<AiTaskId | 'none'>('none');
  const [blocksExpanded, setBlocksExpanded] = useState(false);
  const [preview, setPreview] = useState<AiExportResult | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [action, setAction] = useState<ActionKind>(null);
  const lastParams = useRef('');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const repositories = repositoriesRef.current;
      void Promise.all([
        repositories.groups.fetchGroups(),
        repositories.savings.fetchSavings({ status: 'all' }),
        repositories.people.fetchPeople(),
        repositories.shopping.fetchLists('all'),
        repositories.fixeds.fetchFixeds(),
        repositories.financings.fetchFinancings(),
        repositories.vehicles.fetchVehicles(),
        repositories.bags.fetchBagSummaries(),
      ])
        .then(
          ([
            groupRows,
            savingRows,
            personRows,
            shoppingRows,
            fixedRows,
            financingRows,
            vehicleRows,
            bagRows,
          ]) => {
            if (!active) return;
            setGroups(groupRows);
            setSavings(savingRows);
            setPeople(personRows);
            setShoppingLists(shoppingRows);
            setFixeds(fixedRows ?? []);
            setFinancings(financingRows);
            setVehicles(vehicleRows);
            setBags(bagRows);
          }
        )
        .catch(() => {
          if (!active) return;
          setGroups([]);
          setSavings([]);
          setPeople([]);
          setShoppingLists([]);
          setFixeds([]);
          setFinancings([]);
          setVehicles([]);
          setBags([]);
        });
      return () => {
        active = false;
      };
    }, [])
  );

  useEffect(() => {
    const key = `${params.blocks ?? ''}|${params.groups ?? ''}`;
    if (!params.blocks && !params.groups) return;
    if (lastParams.current === key) return;
    lastParams.current = key;

    const fromParams = parseBlocksParam(params.blocks, enabled);
    setSelectedBlocks(
      fromParams.length > 0 ? fromParams : defaultAiBlocks(enabled)
    );
    setSelectedGroups(parseGroupRefs(params.groups));
  }, [enabled, params.blocks, params.groups]);

  useEffect(() => {
    setSelectedBlocks((current) => {
      const next = current.filter((id) => availableIds.has(id));
      return next.length === current.length ? current : next;
    });
  }, [availableIds]);

  useEffect(() => {
    if (taskId === 'none') return;
    if (!tasks.some((task) => task.id === taskId)) setTaskId('none');
  }, [taskId, tasks]);

  const savingsOptions = useMemo(
    () =>
      savings.flatMap((entry) =>
        typeof entry.id === 'number'
          ? [{ label: entry.saving_name, value: entry.id }]
          : []
      ),
    [savings]
  );
  const peopleOptions = useMemo(
    () =>
      people.flatMap((entry) =>
        typeof entry.id === 'number'
          ? [{ label: entry.name, value: entry.id }]
          : []
      ),
    [people]
  );
  const shoppingOptions = useMemo(
    () =>
      shoppingLists.flatMap((entry) =>
        typeof entry.id === 'number'
          ? [{ label: entry.list_name, value: entry.id }]
          : []
      ),
    [shoppingLists]
  );
  const fixedOptions = useMemo(
    () =>
      fixeds.flatMap((entry) =>
        typeof entry.id === 'number'
          ? [{ label: entry.fixed_name, value: entry.id }]
          : []
      ),
    [fixeds]
  );
  const financingOptions = useMemo(
    () =>
      financings.flatMap((entry) =>
        typeof entry.id === 'number'
          ? [{ label: entry.name, value: entry.id }]
          : []
      ),
    [financings]
  );
  const vehicleOptions = useMemo(
    () =>
      vehicles.flatMap((entry) =>
        typeof entry.id === 'number'
          ? [
              {
                label: entry.plate
                  ? `${entry.name} · ${entry.plate}`
                  : entry.name,
                value: entry.id,
              },
            ]
          : []
      ),
    [vehicles]
  );
  const bagOptions = useMemo(
    () =>
      bags.flatMap((entry) =>
        typeof entry.id === 'number'
          ? [{ label: entry.bag_name, value: entry.id }]
          : []
      ),
    [bags]
  );

  const groupRefs = useMemo(
    () => selectedGroups.map((id) => `Groups:${id}`),
    [selectedGroups]
  );
  const hasGroupScope = usesGroupScope(selectedBlocks);
  const selectedBlockSet = useMemo(
    () => new Set(selectedBlocks),
    [selectedBlocks]
  );
  const showSavings =
    selectedBlockSet.has('savings') && savingsOptions.length > 0;
  const showPeople =
    (selectedBlockSet.has('people') || selectedBlockSet.has('shared')) &&
    peopleOptions.length > 0;
  const showShopping =
    selectedBlockSet.has('shopping') && shoppingOptions.length > 0;
  const showFixeds =
    selectedBlockSet.has('fixeds') && fixedOptions.length > 0;
  const showFinancings =
    selectedBlockSet.has('financings') && financingOptions.length > 0;
  const showVehicles =
    selectedBlockSet.has('vehicle') && vehicleOptions.length > 0;
  const showBags = selectedBlockSet.has('bags') && bagOptions.length > 0;
  const hasScopeControls =
    hasGroupScope ||
    showSavings ||
    showPeople ||
    showShopping ||
    showFixeds ||
    showFinancings ||
    showVehicles ||
    showBags;
  const entitySelection = useMemo(
    () => ({
      savings: selectedSavings.map((id) => `Savings:${id}`),
      people: selectedPeople.map((id) => `People:${id}`),
      shoppingLists: selectedShopping.map((id) => `ShoppingLists:${id}`),
      fixeds: selectedFixeds.map((id) => `Fixed:${id}`),
      financings: selectedFinancings.map((id) => `Financings:${id}`),
      vehicles: selectedVehicles.map((id) => `Vehicles:${id}`),
      bags: selectedBags.map((id) => `Bags:${id}`),
    }),
    [
      selectedBags,
      selectedFinancings,
      selectedFixeds,
      selectedPeople,
      selectedSavings,
      selectedShopping,
      selectedVehicles,
    ]
  );
  const hasGlobalSelection = selectedBlocks.some(
    (id) => !usesGroupScope([id])
  );

  const buildPreview = useCallback(async (): Promise<AiExportResult> => {
    const result = await exportData({
      blocks: selectedBlocks,
      groups: groupRefs,
      ...entitySelection,
      includeNotes,
      includeContext,
      kind: 'data',
    });

    if (format !== 'template') return result;

    const template: AiData = buildAiTemplateData(
      selectedBlocks,
      t('ai.export.templateHelp')
    );
    const envelope = createAiEnvelope({
      kind: 'template',
      blocks: selectedBlocks,
      scope: { groups: [], includeNotes },
      context: emptyAiContext(),
      data: {},
      template,
      appVersion: result.envelope.appVersion,
      schemaVersion: result.envelope.schemaVersion,
      locale: language,
      currency: result.envelope.currency,
      promptToken: result.envelope.promptToken,
    });
    return { envelope, stats: zeroAiStats() };
  }, [
    entitySelection,
    exportData,
    format,
    groupRefs,
    includeContext,
    includeNotes,
    language,
    selectedBlocks,
    t,
  ]);

  useEffect(() => {
    if (selectedBlocks.length === 0) {
      setPreview(null);
      setPreviewError(null);
      setPreviewing(false);
      return;
    }

    let cancelled = false;
    setPreviewing(true);
    setPreviewError(null);
    const timer = setTimeout(() => {
      void buildPreview()
        .then((result) => {
          if (!cancelled) setPreview(result);
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          setPreview(null);
          setPreviewError(
            error instanceof Error ? error.message : String(error)
          );
        })
        .finally(() => {
          if (!cancelled) setPreviewing(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [buildPreview, selectedBlocks.length]);

  const buildPayload = useCallback(
    (result: AiExportResult): ExportPayload => {
      const now = Date.now();
      if (format === 'markdown') {
        const systemPrompt = buildSystemPrompt({
          locale: language,
          context: result.envelope.context,
          promptToken: result.envelope.promptToken,
          enabled,
          blocks: result.envelope.blocks,
          now,
        });
        const taskPrompt =
          taskId !== 'none'
            ? buildTaskPrompt(taskId, {
                locale: language,
                context: result.envelope.context,
                promptToken: result.envelope.promptToken,
                enabled,
                now,
              })
            : null;
        const sections = [systemPrompt];
        if (taskPrompt) {
          sections.push(
            `${t('ai.export.taskSection')}\n\n${taskPrompt}`
          );
        }
        sections.push(
          `${t('ai.export.dataSection')}\n\n\`\`\`json\n${JSON.stringify(
            result.envelope,
            null,
            2
          )}\n\`\`\``
        );
        return {
          text: sections.join('\n\n'),
          fileName: buildAiExportFileName(now, 'md'),
          mimeType: 'text/markdown',
        };
      }

      return {
        text: JSON.stringify(result.envelope, null, 2),
        fileName: buildAiExportFileName(now, 'json'),
        mimeType: 'application/json',
      };
    },
    [enabled, format, language, t, taskId]
  );

  const handleAction = async (kind: Exclude<ActionKind, null>) => {
    setAction(kind);
    try {
      const current = await buildPreview();
      setPreview(current);
      const payload = buildPayload(current);

      if (kind === 'copy') {
        await copyText(payload.text);
        showToast({
          message: t('ai.export.copyReady'),
          type: 'success',
        });
        return;
      }

      if (kind === 'share') {
        await shareTextFile(payload);
        showToast({
          message: t('ai.export.shareReady'),
          type: 'success',
        });
        return;
      }

      const uri = await saveTextToDevice(payload);
      if (uri) {
        showToast({
          message: t('ai.export.saveReady'),
          type: 'success',
        });
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      showToast({
        title: t('ai.export.errorTitle'),
        message: __DEV__
          ? `${t('ai.export.errorBody')}\n${detail}`
          : t('ai.export.errorBody'),
        type: 'error',
        duration: 6000,
      });
    } finally {
      setAction(null);
    }
  };

  const toggleBlock = (block: AiBlockId) => {
    setSelectedBlocks((current) =>
      current.includes(block)
        ? current.filter((id) => id !== block)
        : [...current, block]
    );
  };

  const totalEntities = preview ? sumAiStats(preview.stats) : 0;
  const sizeLabel = useMemo(
    () => (preview ? formatSize(JSON.stringify(preview.envelope).length) : ''),
    [preview]
  );
  const busy = action !== null;

  return (
    <Screen scroll edges={['left', 'right']}>
      <Stack gap='lg'>
        <Stack gap='xs'>
          <AppText variant='title'>{t('ai.export.title')}</AppText>
          <AppText color='muted'>{t('ai.export.description')}</AppText>
        </Stack>

        <AiResponsibilityNotice compact />

        <SectionCard
          title={t('ai.export.blocksTitle')}
          subtitle={t('ai.export.blocksDescription')}
          icon={
            <MaterialIcons
              name='view-module'
              size={20}
              color={colors.primary}
            />
          }
          action={
            <LinkButton
              label={
                blocksExpanded
                  ? t('ai.export.doneEditing')
                  : t('ai.export.editBlocks')
              }
              onPress={() => setBlocksExpanded((value) => !value)}
            />
          }
        >
          {availableBlocks.length === 0 ? (
            <EmptyState
              title={t('ai.export.emptyTitle')}
              description={t('ai.export.blocksEmpty')}
              icon={
                <MaterialIcons
                  name='inbox'
                  size={28}
                  color={colors.textMuted}
                />
              }
            />
          ) : (
            <Stack gap='md'>
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                {selectedBlocks.length === 0 ? (
                  <AppText color='muted'>{t('ai.export.noBlocks')}</AppText>
                ) : (
                  selectedBlocks.map((blockId) => (
                    <Surface
                      key={blockId}
                      variant='muted'
                      padding='sm'
                      radius='pill'
                    >
                      <AppText variant='caption'>
                        {t(aiBlockLabelKey(blockId))}
                      </AppText>
                    </Surface>
                  ))
                )}
              </View>
              <AppText variant='caption' color='muted'>
                {t('ai.export.selectedCount', {
                  count: selectedBlocks.length,
                })}
              </AppText>

              {blocksExpanded ? (
                <Stack gap='md'>
                  {BLOCK_CATEGORIES.map((category) => {
                    const blocks = availableBlocks.filter(
                      (block) => block.category === category
                    );
                    if (blocks.length === 0) return null;
                    return (
                      <Stack key={category} gap='xs'>
                        <AppText variant='caption' color='muted'>
                          {t(`ai.blockGroups.${category}` as TranslationKey)}
                        </AppText>
                        <Surface variant='outlined' padding='none'>
                          {blocks.map((block, index) => {
                            const selected = selectedBlocks.includes(block.id);
                            return (
                              <ListItem
                                key={block.id}
                                title={t(aiBlockLabelKey(block.id))}
                                subtitle={t(aiBlockDescriptionKey(block.id))}
                                selected={selected}
                                leading={
                                  <MaterialIcons
                                    name={
                                      selected
                                        ? 'check-box'
                                        : 'check-box-outline-blank'
                                    }
                                    size={22}
                                    color={
                                      selected
                                        ? colors.primary
                                        : colors.textMuted
                                    }
                                  />
                                }
                                onPress={() => toggleBlock(block.id)}
                                accessibilityRole='checkbox'
                                accessibilityState={{ checked: selected }}
                                showDivider={index < blocks.length - 1}
                              />
                            );
                          })}
                        </Surface>
                      </Stack>
                    );
                  })}
                </Stack>
              ) : null}
            </Stack>
          )}
        </SectionCard>

        {hasScopeControls ? (
          <SectionCard
            title={t('ai.scope.title')}
            subtitle={t('ai.scope.description')}
            icon={
              <MaterialIcons
                name='filter-list'
                size={20}
                color={colors.primary}
              />
            }
          >
            <Stack gap='md'>
              {hasGroupScope ? (
                <Surface variant='outlined' padding='none'>
                  <AiGroupSelector
                    groups={groups}
                    values={selectedGroups}
                    onChange={setSelectedGroups}
                  />
                </Surface>
              ) : null}

              {showSavings ? (
                <MultiSelectField<number>
                  label={t('ai.scope.savingsTitle')}
                  hint={t('ai.scope.savingsHint')}
                  placeholder={t('ai.scope.allSavings')}
                  title={t('ai.scope.savingsTitle')}
                  values={selectedSavings}
                  options={savingsOptions}
                  onChange={setSelectedSavings}
                  doneLabel={t('confirm')}
                  closeLabel={t('cancel')}
                  emptyMessage={t('noOptions')}
                  searchable
                  searchPlaceholder={t('searchPlaceholder')}
                />
              ) : null}

              {showPeople ? (
                <MultiSelectField<number>
                  label={t('ai.scope.peopleTitle')}
                  hint={t('ai.scope.peopleHint')}
                  placeholder={t('ai.scope.allPeople')}
                  title={t('ai.scope.peopleTitle')}
                  values={selectedPeople}
                  options={peopleOptions}
                  onChange={setSelectedPeople}
                  doneLabel={t('confirm')}
                  closeLabel={t('cancel')}
                  emptyMessage={t('noOptions')}
                  searchable
                  searchPlaceholder={t('searchPlaceholder')}
                />
              ) : null}

              {showShopping ? (
                <MultiSelectField<number>
                  label={t('ai.scope.shoppingTitle')}
                  hint={t('ai.scope.shoppingHint')}
                  placeholder={t('ai.scope.allShopping')}
                  title={t('ai.scope.shoppingTitle')}
                  values={selectedShopping}
                  options={shoppingOptions}
                  onChange={setSelectedShopping}
                  doneLabel={t('confirm')}
                  closeLabel={t('cancel')}
                  emptyMessage={t('noOptions')}
                  searchable
                  searchPlaceholder={t('searchPlaceholder')}
                />
              ) : null}

              {showFixeds ? (
                <MultiSelectField<number>
                  label={t('ai.scope.fixedsTitle')}
                  hint={t('ai.scope.fixedsHint')}
                  placeholder={t('ai.scope.allFixeds')}
                  title={t('ai.scope.fixedsTitle')}
                  values={selectedFixeds}
                  options={fixedOptions}
                  onChange={setSelectedFixeds}
                  doneLabel={t('confirm')}
                  closeLabel={t('cancel')}
                  emptyMessage={t('noOptions')}
                  searchable
                  searchPlaceholder={t('searchPlaceholder')}
                />
              ) : null}

              {showFinancings ? (
                <MultiSelectField<number>
                  label={t('ai.scope.financingsTitle')}
                  hint={t('ai.scope.financingsHint')}
                  placeholder={t('ai.scope.allFinancings')}
                  title={t('ai.scope.financingsTitle')}
                  values={selectedFinancings}
                  options={financingOptions}
                  onChange={setSelectedFinancings}
                  doneLabel={t('confirm')}
                  closeLabel={t('cancel')}
                  emptyMessage={t('noOptions')}
                  searchable
                  searchPlaceholder={t('searchPlaceholder')}
                />
              ) : null}

              {showVehicles ? (
                <MultiSelectField<number>
                  label={t('ai.scope.vehicleTitle')}
                  hint={t('ai.scope.vehicleHint')}
                  placeholder={t('ai.scope.allVehicles')}
                  title={t('ai.scope.vehicleTitle')}
                  values={selectedVehicles}
                  options={vehicleOptions}
                  onChange={setSelectedVehicles}
                  doneLabel={t('confirm')}
                  closeLabel={t('cancel')}
                  emptyMessage={t('noOptions')}
                  searchable
                  searchPlaceholder={t('searchPlaceholder')}
                />
              ) : null}

              {showBags ? (
                <MultiSelectField<number>
                  label={t('ai.scope.bagsTitle')}
                  hint={t('ai.scope.bagsHint')}
                  placeholder={t('ai.scope.allBags')}
                  title={t('ai.scope.bagsTitle')}
                  values={selectedBags}
                  options={bagOptions}
                  onChange={setSelectedBags}
                  doneLabel={t('confirm')}
                  closeLabel={t('cancel')}
                  emptyMessage={t('noOptions')}
                  searchable
                  searchPlaceholder={t('searchPlaceholder')}
                />
              ) : null}

              {hasGlobalSelection ? (
                <InlineMessage
                  variant='info'
                  message={t('ai.export.mixedGlobal')}
                />
              ) : null}
            </Stack>
          </SectionCard>
        ) : selectedBlocks.length > 0 ? (
          <InlineMessage
            variant='info'
            message={t('ai.export.globalBlocks')}
          />
        ) : null}

        <SectionCard
          title={t('ai.export.optionsTitle')}
          icon={
            <MaterialIcons
              name='tune'
              size={20}
              color={colors.primary}
            />
          }
        >
          <Stack gap='md'>
            <SwitchField
              label={t('ai.export.includeNotes')}
              description={t('ai.export.includeNotesHint')}
              value={includeNotes}
              onChange={setIncludeNotes}
            />
            <SwitchField
              label={t('ai.export.includeContext')}
              description={t('ai.export.includeContextHint')}
              value={includeContext}
              onChange={setIncludeContext}
            />
            <SelectField<AiExportFormat>
              label={t('ai.export.format')}
              hint={t('ai.export.formatHint')}
              title={t('ai.export.format')}
              value={format}
              options={[
                {
                  label: t('ai.export.formats.json'),
                  value: 'json',
                },
                {
                  label: t('ai.export.formats.markdown'),
                  value: 'markdown',
                },
                {
                  label: t('ai.export.formats.template'),
                  value: 'template',
                },
              ]}
              onChange={setFormat}
              closeLabel={t('cancel')}
            />
            <SelectField<AiTaskId | 'none'>
              label={t('ai.export.task')}
              hint={t('ai.export.taskHint')}
              title={t('ai.export.task')}
              value={taskId}
              options={[
                {
                  label: t('ai.export.noTask'),
                  value: 'none',
                },
                ...tasks.map((task) => ({
                  label: t(
                    `ai.tasks.${task.id}.title` as TranslationKey
                  ),
                  value: task.id,
                })),
              ]}
              onChange={setTaskId}
              disabled={format !== 'markdown'}
              closeLabel={t('cancel')}
            />
          </Stack>
        </SectionCard>

        <SectionCard
          title={t('ai.export.previewTitle')}
          subtitle={t('ai.export.previewDescription')}
          icon={
            <MaterialIcons
              name='preview'
              size={20}
              color={colors.primary}
            />
          }
          footer={
            <Stack gap='sm'>
              <Row gap='sm'>
                <Button
                  label={t('ai.export.share')}
                  variant='outline'
                  size='sm'
                  loading={action === 'share'}
                  disabled={!preview || busy}
                  onPress={() => void handleAction('share')}
                  style={{ flex: 1 }}
                />
                <Button
                  label={t('ai.export.save')}
                  variant='outline'
                  size='sm'
                  loading={action === 'save'}
                  disabled={!preview || busy}
                  onPress={() => void handleAction('save')}
                  style={{ flex: 1 }}
                />
              </Row>
              <Button
                label={t('ai.export.copy')}
                size='sm'
                loading={action === 'copy'}
                disabled={!preview || busy}
                onPress={() => void handleAction('copy')}
              />
            </Stack>
          }
        >
          {selectedBlocks.length === 0 ? (
            <EmptyState
              title={t('ai.export.blocksTitle')}
              description={t('ai.export.blocksEmpty')}
              icon={
                <MaterialIcons
                  name='touch-app'
                  size={28}
                  color={colors.textMuted}
                />
              }
            />
          ) : previewing ? (
            <LoadingState message={t('ai.export.previewLoading')} />
          ) : previewError ? (
            <InlineMessage
              variant='error'
              title={t('ai.export.previewError')}
              message={__DEV__ ? previewError : undefined}
            />
          ) : preview ? (
            <Stack gap='md'>
              <Row justify='space-between' align='center'>
                <AppText variant='label'>
                  {t('ai.export.previewBlocks', {
                    count: selectedBlocks.length,
                  })}
                </AppText>
                <AppText variant='caption' color='muted'>
                  {t('ai.export.previewSize', { size: sizeLabel })}
                </AppText>
              </Row>

              <Surface variant='outlined' padding='none'>
                {selectedBlocks.map((block, index) => (
                  <ListItem
                    key={block}
                    title={t(aiBlockLabelKey(block))}
                    trailing={
                      <AppText variant='label'>
                        {preview.stats[block] ?? 0}
                      </AppText>
                    }
                    showDivider={index < selectedBlocks.length - 1}
                  />
                ))}
              </Surface>

              <Row justify='space-between' align='center'>
                <AppText variant='label'>
                  {t('ai.export.previewEntities', {
                    count: totalEntities,
                  })}
                </AppText>
                {format === 'template' ? (
                  <AppText variant='caption' color='muted'>
                    {t('ai.export.formats.template')}
                  </AppText>
                ) : null}
              </Row>

              {totalEntities === 0 && format !== 'template' ? (
                <InlineMessage
                  variant='info'
                  message={t('ai.export.previewEmpty')}
                />
              ) : null}

              {format === 'template' ? (
                <InlineMessage
                  variant='info'
                  message={t('ai.export.templateNoData')}
                />
              ) : null}

              <AiResponsibilityNotice compact />

              {totalEntities === 0 && format !== 'template' ? (
                <Row gap='md' wrap>
                  <LinkButton
                    label={t('ai.import.title')}
                    onPress={() => router.push('/(ai)/import')}
                  />
                  <LinkButton
                    label={t('headers.help')}
                    onPress={() => router.push('/(help)' as never)}
                  />
                </Row>
              ) : null}
            </Stack>
          ) : null}
        </SectionCard>
      </Stack>
    </Screen>
  );
};
