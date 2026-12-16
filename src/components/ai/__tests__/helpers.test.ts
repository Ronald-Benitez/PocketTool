import {
  buildAiTemplateData,
  defaultAiBlocks,
  isSqlDocument,
  parseBlocksParam,
  parseGroupRefs,
  usesGroupScope,
} from '../helpers';

describe('AI UI helpers', () => {
  it('filters block params by active features and removes duplicates', () => {
    expect(
      parseBlocksParam('groups,budgets,vehicle,groups,unknown', {
        budget: true,
        vehicle: false,
      })
    ).toEqual(['groups', 'budgets']);

    expect(
      parseBlocksParam(['catalogs', 'records'], {
        budget: false,
      })
    ).toEqual(['catalogs', 'records']);
  });

  it('uses the essential blocks as the default selection', () => {
    expect(defaultAiBlocks({ budget: true })).toEqual(['catalogs', 'groups']);
  });

  it('parses group refs and numeric values', () => {
    expect(parseGroupRefs('Groups:12,4,Groups:8,invalid')).toEqual([12, 4, 8]);
    expect(parseGroupRefs(['Groups:3'])).toEqual([3]);
    expect(parseGroupRefs(undefined)).toEqual([]);
  });

  it('knows which blocks respect the group filter', () => {
    expect(usesGroupScope(['records', 'catalogs'])).toBe(true);
    expect(usesGroupScope(['catalogs', 'bags', 'vehicle'])).toBe(false);
  });

  it('rejects SQL dumps before parsing', () => {
    expect(isSqlDocument('BEGIN TRANSACTION;')).toBe(true);
    expect(isSqlDocument('CREATE TABLE Groups (id INTEGER);')).toBe(true);
    expect(isSqlDocument('{"format":"pockettool-ai"}')).toBe(false);
  });

  it('builds a template with examples and help text only', () => {
    const data = buildAiTemplateData(['catalogs', 'groups'], 'Example row');
    expect(data.categories?.[0]._help).toBe('Example row');
    expect(data.groups?.[0].groupName).toBe('December 2026');
    expect(data.records).toBeUndefined();
  });
});
