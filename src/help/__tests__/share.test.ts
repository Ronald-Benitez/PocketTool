import { getHelpTopic, HELP_TOPICS } from '../registry';
import {
  buildHelpCollectionMarkdown,
  buildHelpTopicMarkdown,
} from '../share';

import type { Language, TranslationParams } from '@/src/lang/messages/types';
import type { TranslationKey } from '@/src/lang/messages';
import { translate } from '@/src/lang/translate';

const translator =
  (locale: Language) =>
  (key: TranslationKey, params?: TranslationParams): string =>
    translate(locale, key, params);

const build = (topicId: string, locale: Language) => {
  const topic = getHelpTopic(topicId);
  if (!topic) throw new Error(`Missing help topic ${topicId}`);
  return {
    topic,
    markdown: buildHelpTopicMarkdown(topic, translator(locale), locale),
  };
};

describe('buildHelpTopicMarkdown', () => {
  it.each(['en', 'es'] as const)(
    'includes the official content and guide question in %s',
    (locale) => {
      const { topic, markdown } = build('aiData', locale);
      const t = translator(locale);
      const title = t(topic.titleKey);

      expect(markdown).toContain(`# PocketTool · ${title}`);
      expect(markdown).toContain(t(topic.summaryKey));
      expect(markdown).toContain(t(topic.sections.what.titleKey));
      expect(markdown).toContain(t(topic.sections.what.bodyKey));
      expect(markdown).toContain(t(topic.sections.how.titleKey));
      expect(markdown).toContain(t(topic.sections.how.bodyKey));
      expect(markdown).toContain(t(topic.sections.steps.titleKey));
      expect(markdown).toContain(t(topic.sections.example.titleKey));
      expect(markdown).toContain(t(topic.sections.example.bodyKey));
      expect(markdown).toContain(t(topic.sections.tips.titleKey));
      expect(markdown).toContain(t(topic.sections.tips.bodyKey));
      expect(markdown).toContain(t(topic.sections.warning.titleKey));
      expect(markdown).toContain(t(topic.sections.warning.bodyKey));

      topic.sections.steps.stepKeys.slice(0, 3).forEach((stepKey, index) => {
        expect(markdown).toContain(`${index + 1}. ${t(stepKey)}`);
      });

      expect(markdown).toContain(t('help.share.officialNotice'));
      expect(markdown).toContain(t('help.share.responsibilityNotice'));
      expect(markdown).toContain(
        t('help.share.guideQuestion', { topic: title })
      );
    }
  );

  it('does not include financial data or internal identifiers', () => {
    const { markdown } = build('theme', 'es');

    expect(markdown).not.toMatch(/\$\s?\d/);
    expect(markdown).not.toMatch(
      /\b(created_at|updated_at|deleted_at|record_id|user_id)\b/
    );
  });
});

describe('buildHelpCollectionMarkdown', () => {
  it.each(['en', 'es'] as const)(
    'builds a complete guide with every topic in %s',
    (locale) => {
      const t = translator(locale);
      const markdown = buildHelpCollectionMarkdown(
        HELP_TOPICS,
        t,
        locale,
        'PocketTool · Test'
      );

      expect(markdown).toContain('# PocketTool · Test');
      expect(markdown).toContain(
        t('help.share.collectionGuideQuestion')
      );
      expect(markdown).toContain(t('help.share.officialNotice'));
      for (const topic of HELP_TOPICS.slice(0, 4)) {
        expect(markdown).toContain(`## ${t(topic.titleKey)}`);
      }
    }
  );
});
