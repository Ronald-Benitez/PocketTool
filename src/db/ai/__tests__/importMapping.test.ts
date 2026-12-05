import { z } from 'zod';

import { AiImportError } from '@/src/domain/ai/errors';

import {
  AiRowReader,
  normalizeAiName,
  omitUndefined,
  zodIssuesToAi,
} from '../importMapping';

describe('ai import mapping', () => {
  it('normalizes names with trim and lowercase', () => {
    expect(normalizeAiName('  Comida  ')).toBe('comida');
    expect(normalizeAiName('Diciembre 2026')).toBe('diciembre 2026');
  });

  it('reads camelCase and snake_case aliases and tracks unused fields', () => {
    const reader = new AiRowReader(
      {
        groupName: 'Diciembre 2026',
        group_name: 'ignored',
        goal: '1250.00',
        month: 12,
        isActive: 1,
        unknown: true,
      },
      'data.groups[0]'
    );

    expect(reader.takeString(['groupName', 'group_name'], true)).toBe(
      'Diciembre 2026'
    );
    expect(reader.takeMoney(['goal'], true)).toBe(125_000);
    expect(reader.takeMonth(['month'], true)).toBe(12);
    expect(reader.takeBoolean(['isActive'], false)).toBe(true);
    expect(reader.unused()).toEqual(['group_name', 'unknown']);
  });

  it('reads dates as local midnight and accepts timestamps', () => {
    const reader = new AiRowReader(
      { date: '2026-12-05', other: 1700000000000 },
      'data.records[0]'
    );
    expect(reader.takeDate(['date'], true)).toBe(
      new Date(2026, 11, 5, 0, 0, 0, 0).getTime()
    );
    expect(reader.takeDate(['other'])).toBe(1700000000000);
  });

  it('throws typed errors for bad amounts, dates and months', () => {
    expect(() => {
      new AiRowReader({ amount: 'abc' }, 'row').takeMoney(['amount'], true);
    }).toThrow(AiImportError);
    expect(() => {
      new AiRowReader({ date: 'not-a-date' }, 'row').takeDate(['date'], true);
    }).toThrow(AiImportError);
    expect(() => {
      new AiRowReader({ month: 13 }, 'row').takeMonth(['month'], true);
    }).toThrow(AiImportError);
  });

  it('converts zod issues to paths', () => {
    const schema = z.object({ name: z.string().min(1) });
    const result = schema.safeParse({ name: '' });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(zodIssuesToAi(result.error, 'data.people[0]', 'people')).toEqual([
      {
        code: 'AI_FORMAT_INVALID',
        message: 'String must contain at least 1 character(s)',
        path: 'data.people[0].name',
        block: 'people',
        severity: 'error',
      },
    ]);
  });

  it('removes undefined fields before validation', () => {
    expect(omitUndefined({ a: 1, b: undefined, c: null })).toEqual({
      a: 1,
      c: null,
    });
  });
});
