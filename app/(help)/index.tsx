import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { HelpShareSheet } from '@/src/components/help/HelpShareSheet';
import { HelpTopicView } from '@/src/components/help/HelpTopicView';
import { isHelpTopicEnabled, useFeatures } from '@/src/features';
import {
  HELP_CATEGORIES,
  HELP_TOPICS,
  getHelpTopic,
} from '@/src/help/registry';
import { useWhatsNew } from '@/src/hooks/useWhatsNew';
import type { HelpCategory, HelpTopic } from '@/src/help/types';
import { helpCategoryKey } from '@/src/lang/keys';
import { useLanguage } from '@/src/lang/LanguageContext';
import { Button } from '@/src/ui/actions/Button';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { EmptyState } from '@/src/ui/feedback/EmptyState';
import { MultiSelectField } from '@/src/ui/forms/MultiSelectField';
import { TextField } from '@/src/ui/forms/TextField';
import { Modal } from '@/src/ui/overlays/Modal';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Screen } from '@/src/ui/primitives/Screen';
import { Surface } from '@/src/ui/primitives/Surface';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const Index = () => {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const enabled = useFeatures((state) => state.enabled);
  const [search, setSearch] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<HelpTopic | null>(null);
  const [shareTopics, setShareTopics] = useState<HelpTopic[] | null>(null);
  const [scopeVisible, setScopeVisible] = useState(false);
  const [shareCategories, setShareCategories] = useState<HelpCategory[]>(
    HELP_CATEGORIES
  );
  const openWhatsNew = useWhatsNew((state) => state.openManual);
  const aiTopic = getHelpTopic('aiData');
  const canShareWithAi = Boolean(
    aiTopic && isHelpTopicEnabled(aiTopic.id, enabled)
  );
  const enabledTopics = useMemo(
    () => HELP_TOPICS.filter((topic) => isHelpTopicEnabled(topic.id, enabled)),
    [enabled]
  );
  const shareSelectedTopics = () => {
    const selected = enabledTopics.filter((topic) =>
      shareCategories.includes(topic.category)
    );
    setScopeVisible(false);
    setShareTopics(selected);
  };

  const filteredTopics = useMemo(() => {
    const term = normalize(search);
    return HELP_TOPICS.filter((topic) => {
      if (!isHelpTopicEnabled(topic.id, enabled)) return false;
      const text = [
        t(topic.titleKey),
        t(topic.summaryKey),
        t(topic.sections.what.titleKey),
        t(topic.sections.what.bodyKey),
        t(topic.sections.how.titleKey),
        t(topic.sections.how.bodyKey),
        ...topic.sections.steps.stepKeys.map((key) => t(key)),
        t(topic.sections.example.bodyKey),
        t(topic.sections.tips.bodyKey),
        t(topic.sections.warning.bodyKey),
      ].join(' ');
      return normalize(text).includes(term);
    });
  }, [enabled, search, t]);

  if (selectedTopic) {
    return (
      <Screen scroll edges={['left', 'right']}>
        <HelpTopicView
          topic={selectedTopic}
          onBack={() => setSelectedTopic(null)}
          onSelectTopic={setSelectedTopic}
        />
      </Screen>
    );
  }

  return (
    <>
    <Screen scroll edges={['left', 'right']}>
      <Stack gap='lg'>
        <Stack gap='xs'>
          <AppText variant='title'>{t('help.hub.title')}</AppText>
          <AppText color='muted'>{t('help.hub.subtitle')}</AppText>
        </Stack>

        <TextField
          value={search}
          onChangeText={setSearch}
          placeholder={t('help.hub.searchPlaceholder')}
          leftIcon={<MaterialIcons name='search' size={18} color={colors.textMuted} />}
          autoCapitalize='none'
          autoCorrect={false}
        />

        <Surface variant='outlined' padding='none'>
          <ListItem
            title={t('help.hub.whatsNewTitle')}
            subtitle={t('help.hub.whatsNewSubtitle')}
            leading={
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: colors.surfaceMuted,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MaterialIcons name='new-releases' size={18} color={colors.primary} />
              </View>
            }
            trailing={
              <MaterialIcons
                name='chevron-right'
                size={20}
                color={colors.textMuted}
              />
            }
            onPress={openWhatsNew}
          />
        </Surface>

        {canShareWithAi && aiTopic ? (
          <Surface variant='outlined' padding='none'>
            <ListItem
              title={t('help.share.hubTitle')}
              subtitle={t('help.share.hubSubtitle')}
              leading={
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: colors.surfaceMuted,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MaterialIcons
                    name='share'
                    size={18}
                    color={colors.primary}
                  />
                </View>
              }
              trailing={
                <MaterialIcons
                  name='chevron-right'
                  size={20}
                  color={colors.textMuted}
                />
              }
              onPress={() => setSelectedTopic(aiTopic)}
            />
          </Surface>
        ) : null}

        <Surface variant='outlined' padding='none'>
          <ListItem
            title={t('help.share.allTitle')}
            subtitle={t('help.share.allSubtitle')}
            leading={
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: colors.surfaceMuted,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MaterialIcons
                  name='menu-book'
                  size={18}
                  color={colors.primary}
                />
              </View>
            }
            trailing={
              <MaterialIcons
                name='chevron-right'
                size={20}
                color={colors.textMuted}
              />
            }
            onPress={() => setShareTopics(enabledTopics)}
            showDivider
          />
          <ListItem
            title={t('help.share.blocksTitle')}
            subtitle={t('help.share.blocksSubtitle')}
            leading={
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: colors.surfaceMuted,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MaterialIcons
                  name='view-module'
                  size={18}
                  color={colors.primary}
                />
              </View>
            }
            trailing={
              <MaterialIcons
                name='chevron-right'
                size={20}
                color={colors.textMuted}
              />
            }
            onPress={() => {
              setShareCategories(HELP_CATEGORIES);
              setScopeVisible(true);
            }}
          />
        </Surface>

        {filteredTopics.length === 0 ? (
          <EmptyState
            title={t('help.hub.noResults')}
            icon={<MaterialIcons name='search-off' size={28} color={colors.textMuted} />}
          />
        ) : (
          HELP_CATEGORIES.map((category) => {
            const topics = filteredTopics.filter((topic) => topic.category === category);
            if (topics.length === 0) return null;

            return (
              <Stack key={category} gap='sm'>
                <AppText variant='subtitle'>{t(helpCategoryKey(category))}</AppText>
                <Surface variant='outlined' padding='none'>
                  {topics.map((topic, index) => (
                    <ListItem
                      key={topic.id}
                      title={t(topic.titleKey)}
                      subtitle={t(topic.summaryKey)}
                      leading={
                        <View
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 16,
                            backgroundColor: colors.surfaceMuted,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <MaterialIcons
                            name={topic.icon}
                            size={18}
                            color={colors.primary}
                          />
                        </View>
                      }
                      trailing={
                        <MaterialIcons
                          name='chevron-right'
                          size={20}
                          color={colors.textMuted}
                        />
                      }
                      onPress={() => setSelectedTopic(topic)}
                      showDivider={index < topics.length - 1}
                    />
                  ))}
                </Surface>
              </Stack>
            );
          })
        )}
      </Stack>
    </Screen>

    <Modal
      visible={scopeVisible}
      onClose={() => setScopeVisible(false)}
      title={t('help.share.scopeTitle')}
      closeLabel={t('cancel')}
      footer={
        <Row gap='sm' style={{ flex: 1 }}>
          <Button
            label={t('cancel')}
            variant='outline'
            onPress={() => setScopeVisible(false)}
            style={{ flex: 1 }}
          />
          <Button
            label={t('help.share.shareSelected')}
            onPress={shareSelectedTopics}
            disabled={shareCategories.length === 0}
            style={{ flex: 1 }}
          />
        </Row>
      }
    >
      <Stack gap='md'>
        <AppText color='muted'>{t('help.share.scopeHint')}</AppText>
        <MultiSelectField<HelpCategory>
          label={t('help.share.scopeTitle')}
          values={shareCategories}
          options={HELP_CATEGORIES.map((category) => ({
            label: t(helpCategoryKey(category)),
            value: category,
          }))}
          onChange={setShareCategories}
          doneLabel={t('confirm')}
          closeLabel={t('cancel')}
        />
      </Stack>
    </Modal>

    <HelpShareSheet
      visible={Boolean(shareTopics)}
      topics={shareTopics ?? undefined}
      onClose={() => setShareTopics(null)}
    />
    </>
  );
};

export default Index;
