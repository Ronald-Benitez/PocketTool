import { SCHEMA_VERSION } from '@/src/db/schema/tables';

import {
  AI_FORMAT,
  AI_FORMAT_VERSION,
  createAiEnvelope,
  parseAiEnvelope,
  validateAiEnvelope,
} from '../contract';
import { AiImportError } from '../errors';

const now = Date.UTC(2026, 11, 5, 12, 0, 0, 0);

const buildEnvelope = () =>
  createAiEnvelope({
    blocks: ['groups', 'catalogs'],
    context: {
      groups: [
        {
          ref: 'Groups:1',
          name: 'Diciembre 2026',
          year: 2026,
          month: 12,
          periodStart: '2026-12-01',
          periodEnd: '2026-12-31',
        },
      ],
    },
    data: { groups: [{ ref: 'Groups:1', groupName: 'Diciembre 2026' }] },
    appVersion: '4.0.7',
    locale: 'es',
    currency: 'USD',
    promptToken: 'ai1-8f3c2a19',
    now,
  });

describe('ai contract', () => {
  it('creates a valid v1 envelope', () => {
    const envelope = buildEnvelope();
    expect(envelope.format).toBe(AI_FORMAT);
    expect(envelope.formatVersion).toBe(AI_FORMAT_VERSION);
    expect(envelope.kind).toBe('data');
    expect(envelope.blocks).toEqual(['groups', 'catalogs']);
    expect(envelope.scope.includeNotes).toBe(true);
    expect(envelope.createdAt).toBe('2026-12-05T12:00:00.000Z');
  });

  it('parses pure JSON and fenced Markdown', () => {
    const json = JSON.stringify(buildEnvelope());
    expect(validateAiEnvelope(parseAiEnvelope(json))).toMatchObject({
      format: AI_FORMAT,
      blocks: ['groups', 'catalogs'],
    });

    const markdown = `Here is the result:\n\`\`\`json\n${json}\n\`\`\`\nThanks`;
    expect(validateAiEnvelope(parseAiEnvelope(markdown))).toMatchObject({
      format: AI_FORMAT,
    });
  });

  it('parses the first JSON object in prose', () => {
    const json = JSON.stringify(buildEnvelope());
    expect(parseAiEnvelope(`Answer: ${json} end`)).toMatchObject({
      format: AI_FORMAT,
    });
  });

  it('rejects invalid documents', () => {
    expect(() => parseAiEnvelope('not json')).toThrow(AiImportError);
    expect(() => validateAiEnvelope({})).toThrow(AiImportError);
    expect(() =>
      validateAiEnvelope({ ...buildEnvelope(), format: 'other' })
    ).toThrow(AiImportError);
  });

  it('rejects unsupported versions and unknown blocks', () => {
    expect(() =>
      validateAiEnvelope({ ...buildEnvelope(), formatVersion: 2 })
    ).toThrow(AiImportError);

    expect(() =>
      validateAiEnvelope({
        ...buildEnvelope(),
        schemaVersion: SCHEMA_VERSION + 1,
      })
    ).toThrow(AiImportError);

    expect(() =>
      validateAiEnvelope({ ...buildEnvelope(), blocks: ['unknown'] })
    ).toThrow(AiImportError);
  });

  it('requires the envelope fields', () => {
    const envelope = buildEnvelope();
    const { promptToken: _promptToken, ...withoutToken } = envelope;
    expect(() => validateAiEnvelope(withoutToken)).toThrow(AiImportError);

    const { data: _data, ...withoutData } = envelope;
    expect(() => validateAiEnvelope(withoutData)).toThrow(AiImportError);
  });
});
