/* eslint-disable @typescript-eslint/no-require-imports */
import {
  DEFAULT_EVOLUTION_SELECTORS,
  lastRangeGroupIds,
  normalizeEvolutionSelectors,
} from '../useEvolutionSelectors';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const groupIds = [10, 20, 30, 40];

describe('evolution selectors persistence', () => {
  it('restores a valid stored selection in group order', () => {
    const restored = normalizeEvolutionSelectors(
      JSON.stringify({
        range: 3,
        selectedGroupIds: [40, 20],
        chartMode: 'accumulated',
        heatmapDimension: 'category',
        calendarMode: 'month',
        topLimit: 10,
        topLabelMode: 'icon',
      }),
      groupIds
    );
    expect(restored).toEqual({
      range: 3,
      selectedGroupIds: [20, 40],
      chartMode: 'accumulated',
      heatmapDimension: 'category',
      calendarMode: 'month',
      topLimit: 10,
      topLabelMode: 'icon',
    });
  });

  it('defaults the top label mode to name', () => {
    expect(normalizeEvolutionSelectors({}, groupIds).topLabelMode).toBe('name');
  });

  it('restores a valid top label mode', () => {
    expect(
      normalizeEvolutionSelectors({ topLabelMode: 'icon' }, groupIds)
        .topLabelMode
    ).toBe('icon');
  });

  it('ignores an invalid top label mode', () => {
    expect(
      normalizeEvolutionSelectors({ topLabelMode: 'bars' }, groupIds)
        .topLabelMode
    ).toBe('name');
  });

  it('falls back to the last range when the stored ids no longer exist', () => {
    const restored = normalizeEvolutionSelectors(
      {
        range: 3,
        selectedGroupIds: [99, 100],
        chartMode: 'balance',
        heatmapDimension: 'type',
        calendarMode: 'group',
      },
      groupIds
    );
    expect(restored.selectedGroupIds).toEqual([20, 30, 40]);
    expect(restored.range).toBe(3);
  });

  it('keeps valid ids and drops the ones that disappeared', () => {
    const restored = normalizeEvolutionSelectors(
      { range: 6, selectedGroupIds: [10, 999] },
      groupIds
    );
    expect(restored.selectedGroupIds).toEqual([10]);
  });

  it('uses the defaults for corrupt JSON', () => {
    expect(normalizeEvolutionSelectors('{invalid', groupIds)).toEqual({
      ...DEFAULT_EVOLUTION_SELECTORS,
      selectedGroupIds: [10, 20, 30, 40],
    });
  });

  it('uses the defaults for invalid values', () => {
    expect(
      normalizeEvolutionSelectors(
        {
          range: 7,
          selectedGroupIds: 'not-an-array',
          chartMode: 'pie',
          heatmapDimension: 'person',
          calendarMode: 'year',
          topLimit: 7,
          topLabelMode: 'bars',
        },
        groupIds
      )
    ).toEqual({
      ...DEFAULT_EVOLUTION_SELECTORS,
      selectedGroupIds: [10, 20, 30, 40],
    });
  });

  it('limits the fallback to the available groups', () => {
    expect(lastRangeGroupIds(groupIds, 12)).toEqual([10, 20, 30, 40]);
    expect(lastRangeGroupIds([], 6)).toEqual([]);
  });
});
