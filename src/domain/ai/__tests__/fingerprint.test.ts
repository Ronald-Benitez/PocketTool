import type { AiContext } from '../types';
import {
  buildPromptToken,
  buildPromptTokenFromContext,
  getPromptTokenState,
  isPromptTokenStale,
} from '../prompts/fingerprint';

const context = (category: string): AiContext => ({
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
  catalogs: {
    recordTypes: [{ name: 'Gasto', effect: '-' }],
    categories: [category],
    paymentMethods: [{ name: 'Efectivo', type: 'Efectivo' }],
    paymentTypes: ['Efectivo'],
  },
  people: [
    { ref: 'People:1', name: 'Ana', active: true },
  ],
  fixeds: [],
});

describe('ai prompt token', () => {
  it('builds a stable token', () => {
    const token = buildPromptTokenFromContext(context('Comida'), 31);
    expect(token).toMatch(/^ai1-[0-9a-f]{8}$/);
    expect(buildPromptTokenFromContext(context('Comida'), 31)).toBe(token);
  });

  it('is independent from catalog order', () => {
    const base = context('Comida');
    const reordered: AiContext = {
      ...base,
      catalogs: {
        ...base.catalogs,
        categories: [...base.catalogs.categories].reverse(),
        recordTypes: [...base.catalogs.recordTypes].reverse(),
      },
      groups: [...base.groups].reverse(),
      people: [...base.people].reverse(),
    };
    expect(buildPromptTokenFromContext(reordered, 31)).toBe(
      buildPromptTokenFromContext(base, 31)
    );
  });

  it('changes when a catalog, group or person changes', () => {
    const base = buildPromptTokenFromContext(context('Comida'), 31);
    expect(buildPromptTokenFromContext(context('Transporte'), 31)).not.toBe(
      base
    );

    const anotherGroup = context('Comida');
    anotherGroup.groups[0] = {
      ...anotherGroup.groups[0],
      name: 'Enero 2027',
    };
    expect(buildPromptTokenFromContext(anotherGroup, 31)).not.toBe(base);

    const anotherPerson = context('Comida');
    anotherPerson.people[0] = { ...anotherPerson.people[0], name: 'Luis' };
    expect(buildPromptTokenFromContext(anotherPerson, 31)).not.toBe(base);
  });

  it('changes with schema and contract versions', () => {
    const base = buildPromptToken({
      schemaVersion: 31,
      catalogs: context('Comida').catalogs,
      groups: context('Comida').groups,
      people: context('Comida').people,
    });
    expect(
      buildPromptToken({
        schemaVersion: 32,
        catalogs: context('Comida').catalogs,
        groups: context('Comida').groups,
        people: context('Comida').people,
      })
    ).not.toBe(base);
  });

  it('reports updated and stale states', () => {
    expect(getPromptTokenState('ai1-1234abcd', 'ai1-1234abcd')).toBe('updated');
    expect(getPromptTokenState('ai1-1234abcd', 'ai1-ffffffff')).toBe('stale');
    expect(getPromptTokenState(null, 'ai1-1234abcd')).toBe('stale');
    expect(isPromptTokenStale(undefined, 'ai1-1234abcd')).toBe(true);
  });
});
