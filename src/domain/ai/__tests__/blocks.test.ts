import {
  AI_BLOCKS,
  AI_BLOCK_IDS,
  filterAiBlocksByFeature,
  getAiBlock,
  getAiBlocks,
  isAiBlockEnabled,
  isAiBlockId,
} from '../blocks';

describe('ai blocks', () => {
  it('registers the 13 blocks', () => {
    expect(AI_BLOCK_IDS).toHaveLength(13);
    for (const id of AI_BLOCK_IDS) {
      expect(isAiBlockId(id)).toBe(true);
      expect(getAiBlock(id).id).toBe(id);
      expect(AI_BLOCKS[id].tables.length).toBeGreaterThan(0);
    }
  });

  it('keeps core blocks always available', () => {
    const available = getAiBlocks({});
    const ids = available.map((block) => block.id);
    expect(ids).toEqual(
      expect.arrayContaining(['catalogs', 'groups', 'bags', 'records'])
    );
    expect(ids).not.toContain('budgets');
    expect(ids).not.toContain('vehicle');
  });

  it('filters blocks by active features', () => {
    const ids = getAiBlocks({ budget: true, vehicle: true }).map(
      (block) => block.id
    );
    expect(ids).toContain('budgets');
    expect(ids).toContain('vehicle');
    expect(ids).not.toContain('savings');

    expect(filterAiBlocksByFeature(['budgets', 'catalogs'], {})).toEqual([
      'catalogs',
    ]);
  });

  it('reports whether a block is enabled', () => {
    expect(isAiBlockEnabled('catalogs', {})).toBe(true);
    expect(isAiBlockEnabled('budgets', {})).toBe(false);
    expect(isAiBlockEnabled('budgets', { budget: true })).toBe(true);
  });

  it('maps feature ownership from the annex', () => {
    expect(AI_BLOCKS.people.feature).toBe('people');
    expect(AI_BLOCKS.budgets.feature).toBe('budget');
    expect(AI_BLOCKS.shopping.feature).toBe('shopping');
    expect(AI_BLOCKS.fixeds.feature).toBe('fixeds');
    expect(AI_BLOCKS.financings.feature).toBe('financings');
    expect(AI_BLOCKS.savings.feature).toBe('savings');
    expect(AI_BLOCKS.vehicle.feature).toBe('vehicle');
    expect(AI_BLOCKS.closings.feature).toBe('closing');
    expect(AI_BLOCKS.shared.feature).toBe('shared');
    expect(AI_BLOCKS.catalogs.feature).toBeNull();
    expect(AI_BLOCKS.groups.feature).toBeNull();
    expect(AI_BLOCKS.records.feature).toBeNull();
    expect(AI_BLOCKS.bags.feature).toBeNull();
  });
});
