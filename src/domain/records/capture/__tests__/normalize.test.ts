import { extractDate } from '../dates';
import {
  findCatalogMatch,
  CATEGORY_ALIAS_GROUPS,
} from '../matching';
import {
  capitalizeFirst,
  hasTokenSequence,
  normalizeText,
  tokenize,
  tokenizeWithRaw,
} from '../normalize';
import { parseNumberWords, replaceSpokenNumbers } from '../numberWords';

describe('normalize helpers', () => {
  it('folds accents and case', () => {
    expect(normalizeText('  Súper Mercado  ')).toBe('  super mercado  ');
    expect(tokenize('Súper-Mercado 20')).toEqual(['super', 'mercado', '20']);
    expect(capitalizeFirst('super mercado')).toBe('Super mercado');
  });

  it('keeps raw tokens with positions', () => {
    expect(tokenizeWithRaw('20 Súper, Visa').map((token) => token.raw)).toEqual([
      '20',
      'Súper',
      'Visa',
    ]);
  });

  it('detects token sequences', () => {
    expect(hasTokenSequence(['pague', 'la', 'tarjeta'], ['la', 'tarjeta'])).toBe(true);
    expect(hasTokenSequence(['pague', 'la', 'tarjeta'], ['tarjeta', 'la'])).toBe(false);
  });
});

describe('extractDate', () => {
  const now = new Date(2026, 11, 24, 10, 30).getTime();

  it('reads explicit dd/mm and dd/mm/yyyy', () => {
    expect(extractDate('compre 20/12 super', now).date).toBe(
      new Date(2026, 11, 20).getTime()
    );
    expect(extractDate('20/12/2025 super', now).date).toBe(
      new Date(2025, 11, 20).getTime()
    );
    expect(extractDate('20-12 super', now).date).toBe(
      new Date(2026, 11, 20).getTime()
    );
  });

  it('reads relative words', () => {
    expect(extractDate('hoy super', now)).toEqual({
      date: now,
      matched: 'hoy',
    });
    expect(extractDate('ayer super', now).date).toBe(
      new Date(2026, 11, 23).getTime()
    );
    expect(extractDate('anteayer super', now).date).toBe(
      new Date(2026, 11, 22).getTime()
    );
    expect(extractDate('yesterday super', now).date).toBe(
      new Date(2026, 11, 23).getTime()
    );
  });

  it('keeps now when no date is present or the date is invalid', () => {
    expect(extractDate('super visa 20', now)).toEqual({ date: now, matched: null });
    expect(extractDate('99/99 super', now)).toEqual({ date: now, matched: null });
  });
});

describe('number words', () => {
  it('parses Spanish and English words', () => {
    expect(parseNumberWords(['veinte'])).toBe(20);
    expect(parseNumberWords(['treinta', 'y', 'cinco'])).toBe(35);
    expect(parseNumberWords(['veinte', 'con', 'cincuenta'])).toBe(20.5);
    expect(parseNumberWords(['doscientos', 'cincuenta'])).toBe(250);
    expect(parseNumberWords(['one', 'hundred', 'twenty'])).toBe(120);
    expect(parseNumberWords(['one', 'thousand'])).toBe(1000);
    expect(parseNumberWords(['super'])).toBeNull();
  });

  it('replaces spoken numbers in text preserving the rest', () => {
    expect(replaceSpokenNumbers('veinte dolares super visa')).toBe(
      '20 dolares super visa'
    );
    expect(replaceSpokenNumbers('veinte con cincuenta super')).toBe(
      '20.50 super'
    );
    expect(replaceSpokenNumbers('one hundred twenty groceries')).toBe(
      '120 groceries'
    );
    expect(replaceSpokenNumbers('20 super visa')).toBe('20 super visa');
    expect(replaceSpokenNumbers('compre una super visa')).toBe(
      'compre una super visa'
    );
  });
});

describe('findCatalogMatch', () => {
  const categories = [
    { id: 1, name: 'Groceries' },
    { id: 2, name: 'Gas' },
  ];

  it('matches an exact name', () => {
    const result = findCatalogMatch('20 groceries visa', categories, CATEGORY_ALIAS_GROUPS);
    expect(result.match?.id).toBe(1);
    expect(result.matchedExactTerms).toContain('groceries');
  });

    it('matches an alias without treating the alias as an exact term', () => {
    const result = findCatalogMatch('20 super visa', categories, CATEGORY_ALIAS_GROUPS);
    expect(result.match?.id).toBe(1);
    expect(result.matchedExactTerms).toEqual([]);
    expect(result.matchedAliasTerms).toContain('super');
  });

  it('matches prefixes and small typos', () => {
    expect(
      findCatalogMatch('20 grocries', categories, []).match?.id
    ).toBe(1);
    expect(
      findCatalogMatch('20 gasolina', categories, CATEGORY_ALIAS_GROUPS).match?.id
    ).toBe(2);
  });

  it('returns candidates when two options tie', () => {
    const result = findCatalogMatch(
      '20 super',
      [
        { id: 1, name: 'Groceries' },
        { id: 3, name: 'Supermercado' },
      ],
      CATEGORY_ALIAS_GROUPS
    );
    expect(result.match).toBeNull();
    expect(result.candidates.map((candidate) => candidate.id)).toEqual([1, 3]);
  });

  it('returns no match for unrelated text', () => {
    const result = findCatalogMatch('20 zzzzz', categories, CATEGORY_ALIAS_GROUPS);
    expect(result.match).toBeNull();
    expect(result.candidates).toEqual([]);
  });
});
