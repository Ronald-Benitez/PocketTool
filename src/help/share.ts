import type {
  Language,
  TranslationParams,
} from '@/src/lang/messages/types';
import type { TranslationKey } from '@/src/lang/messages';
import { translate } from '@/src/lang/translate';

import type { HelpTopic } from './types';

type Translator = (
  key: TranslationKey,
  params?: TranslationParams
) => string;

const buildTopicBody = (
  topic: HelpTopic,
  t: Translator,
  headingLevel: '#' | '##'
): string => {
  const heading = headingLevel === '#' ? '#' : '##';
  const subheading = headingLevel === '#' ? '##' : '###';
  const steps = topic.sections.steps.stepKeys
    .slice(0, 3)
    .map((stepKey, index) => `${index + 1}. ${t(stepKey)}`);

  return [
    `${heading} ${t(topic.titleKey)}`,
    '',
    `> ${t(topic.summaryKey)}`,
    '',
    `${subheading} ${t(topic.sections.what.titleKey)}`,
    t(topic.sections.what.bodyKey),
    '',
    `${subheading} ${t(topic.sections.how.titleKey)}`,
    t(topic.sections.how.bodyKey),
    '',
    `${subheading} ${t(topic.sections.steps.titleKey)}`,
    ...steps,
    '',
    `${subheading} ${t(topic.sections.example.titleKey)}`,
    t(topic.sections.example.bodyKey),
    '',
    `${subheading} ${t(topic.sections.tips.titleKey)}`,
    t(topic.sections.tips.bodyKey),
    '',
    `${subheading} ${t(topic.sections.warning.titleKey)}`,
    t(topic.sections.warning.bodyKey),
  ].join('\n');
};

const notices = (
  locale: Language,
  topicTitle: string,
  collection = false
): string[] => {
  const copy = (key: TranslationKey, params?: TranslationParams) =>
    translate(locale, key, params);
  return [
    '---',
    '',
    copy('help.share.officialNotice'),
    '',
    copy('help.share.responsibilityNotice'),
    '',
    `**${copy('help.share.guideLabel')}:** ${copy(
      collection
        ? 'help.share.collectionGuideQuestion'
        : 'help.share.guideQuestion',
      { topic: topicTitle }
    )}`,
  ];
};

/**
 * Builds the official Markdown for a help topic. Topic content comes from the
 * active translator, while the document-level notices use `locale` so the
 * generated file is always in the requested language.
 */
export const buildHelpTopicMarkdown = (
  topic: HelpTopic,
  t: Translator,
  locale: Language
): string => {
  const topicTitle = t(topic.titleKey);
  const copy = (key: TranslationKey, params?: TranslationParams) =>
    translate(locale, key, params);

  return [
    `# ${copy('help.share.markdownTitle', { topic: topicTitle })}`,
    '',
    buildTopicBody(topic, t, '##'),
    '',
    ...notices(locale, topicTitle),
    '',
  ].join('\n');
};

/**
 * Builds a Markdown document with several help topics, either the complete
 * help center or a block selected by category.
 */
export const buildHelpCollectionMarkdown = (
  topics: HelpTopic[],
  t: Translator,
  locale: Language,
  title: string
): string => {
  const copy = (key: TranslationKey, params?: TranslationParams) =>
    translate(locale, key, params);
  const body = topics
    .map((topic) => buildTopicBody(topic, t, '##'))
    .join('\n\n---\n\n');

  return [
    `# ${title}`,
    '',
    copy('help.share.collectionIntro', { count: topics.length }),
    '',
    body,
    '',
    ...notices(locale, title, true),
    '',
  ].join('\n');
};
