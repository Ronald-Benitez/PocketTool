import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { EvolutionHeatmapDimension } from '@/src/domain/summaries/groupEvolution';

export const EVOLUTION_SELECTORS_KEY = 'summaries_evolution_selectors';

export type EvolutionRange = 3 | 6 | 12;
export type EvolutionChartMode = 'balance' | 'accumulated';
export type EvolutionCalendarMode = 'group' | 'month';
export type EvolutionTopLimit = 5 | 10 | 15 | 20;
export type EvolutionTopLabelMode = 'name' | 'icon';

export type EvolutionSelectors = {
  range: EvolutionRange;
  selectedGroupIds: number[];
  chartMode: EvolutionChartMode;
  heatmapDimension: EvolutionHeatmapDimension;
  calendarMode: EvolutionCalendarMode;
  topLimit: EvolutionTopLimit;
  topLabelMode: EvolutionTopLabelMode;
};

export const EVOLUTION_TOP_LIMITS: EvolutionTopLimit[] = [5, 10, 15, 20];

export const EVOLUTION_HEATMAP_DIMENSIONS: EvolutionHeatmapDimension[] = [
  'type',
  'paymentType',
  'category',
  'method',
];

export const DEFAULT_EVOLUTION_SELECTORS: EvolutionSelectors = {
  range: 6,
  selectedGroupIds: [],
  chartMode: 'balance',
  heatmapDimension: 'type',
  calendarMode: 'group',
  topLimit: 5,
  topLabelMode: 'name',
};

const isRange = (value: unknown): value is EvolutionRange =>
  value === 3 || value === 6 || value === 12;

const isChartMode = (value: unknown): value is EvolutionChartMode =>
  value === 'balance' || value === 'accumulated';

const isCalendarMode = (value: unknown): value is EvolutionCalendarMode =>
  value === 'group' || value === 'month';

const isTopLimit = (value: unknown): value is EvolutionTopLimit =>
  EVOLUTION_TOP_LIMITS.includes(value as EvolutionTopLimit);

const isTopLabelMode = (value: unknown): value is EvolutionTopLabelMode =>
  value === 'name' || value === 'icon';

const isHeatmapDimension = (
  value: unknown
): value is EvolutionHeatmapDimension =>
  typeof value === 'string' &&
  EVOLUTION_HEATMAP_DIMENSIONS.includes(value as EvolutionHeatmapDimension);

const parseRaw = (raw: unknown): Record<string, unknown> => {
  let value = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
};

export const lastRangeGroupIds = (
  groupIds: readonly number[],
  range: EvolutionRange
): number[] =>
  groupIds
    .filter((id) => typeof id === 'number' && Number.isInteger(id))
    .slice(-range);

const normalizeSelectedGroupIds = (
  value: unknown,
  groupIds: readonly number[],
  range: EvolutionRange
): number[] => {
  const available = new Set(groupIds);
  const stored = new Set(
    Array.isArray(value)
      ? value.filter(
          (id): id is number =>
            typeof id === 'number' &&
            Number.isInteger(id) &&
            available.has(id)
        )
      : []
  );
  // Keep the group order used by the screen and drop ids that no longer exist.
  const valid = groupIds.filter((id) => stored.has(id));
  return valid.length > 0 ? valid : lastRangeGroupIds(groupIds, range);
};

/**
 * Pure normalizer for the persisted evolution selectors. It accepts the raw
 * AsyncStorage value (string or already parsed) and the current group ids.
 * Invalid enum values fall back to their defaults and a selection without
 * valid groups falls back to the last range.
 */
export const normalizeEvolutionSelectors = (
  raw: unknown,
  groupIds: readonly number[]
): EvolutionSelectors => {
  const stored = parseRaw(raw);
  const range = isRange(stored.range)
    ? stored.range
    : DEFAULT_EVOLUTION_SELECTORS.range;
  return {
    range,
    selectedGroupIds: normalizeSelectedGroupIds(
      stored.selectedGroupIds,
      groupIds,
      range
    ),
    chartMode: isChartMode(stored.chartMode)
      ? stored.chartMode
      : DEFAULT_EVOLUTION_SELECTORS.chartMode,
    heatmapDimension: isHeatmapDimension(stored.heatmapDimension)
      ? stored.heatmapDimension
      : DEFAULT_EVOLUTION_SELECTORS.heatmapDimension,
    calendarMode: isCalendarMode(stored.calendarMode)
      ? stored.calendarMode
      : DEFAULT_EVOLUTION_SELECTORS.calendarMode,
    topLimit: isTopLimit(stored.topLimit)
      ? stored.topLimit
      : DEFAULT_EVOLUTION_SELECTORS.topLimit,
    topLabelMode: isTopLabelMode(stored.topLabelMode)
      ? stored.topLabelMode
      : DEFAULT_EVOLUTION_SELECTORS.topLabelMode,
  };
};

type EvolutionSelectorsState = EvolutionSelectors & {
  restored: boolean;
};

const pickSelectors = ({
  range,
  selectedGroupIds,
  chartMode,
  heatmapDimension,
  calendarMode,
  topLimit,
  topLabelMode,
}: EvolutionSelectorsState): EvolutionSelectors => ({
  range,
  selectedGroupIds,
  chartMode,
  heatmapDimension,
  calendarMode,
  topLimit,
  topLabelMode,
});

const sameIds = (left: readonly number[], right: readonly number[]) =>
  left.length === right.length &&
  left.every((id, index) => id === right[index]);

export const useEvolutionSelectors = (groupIds: readonly number[]) => {
  const [state, setState] = useState<EvolutionSelectorsState>({
    ...DEFAULT_EVOLUTION_SELECTORS,
    restored: false,
  });
  const groupIdsRef = useRef(groupIds);
  groupIdsRef.current = groupIds;
  const groupKey = groupIds.join(',');

  // Restore once, after the groups are available, so ids can be validated.
  useEffect(() => {
    if (state.restored || groupIdsRef.current.length === 0) return;
    let active = true;
    AsyncStorage.getItem(EVOLUTION_SELECTORS_KEY)
      .then((raw) => {
        if (!active) return;
        setState({
          ...normalizeEvolutionSelectors(raw, groupIdsRef.current),
          restored: true,
        });
      })
      .catch(() => {
        if (!active) return;
        setState({
          ...normalizeEvolutionSelectors(null, groupIdsRef.current),
          restored: true,
        });
      });
    return () => {
      active = false;
    };
  }, [groupKey, state.restored]);

  // Save only after the restore finished, never the initial placeholder.
  useEffect(() => {
    if (!state.restored) return;
    AsyncStorage.setItem(
      EVOLUTION_SELECTORS_KEY,
      JSON.stringify(pickSelectors(state))
    ).catch(() => {
      // Preferences are optional.
    });
  }, [state]);

  // If a selected group disappears after restoring, revalidate the selection.
  useEffect(() => {
    if (!state.restored || groupIdsRef.current.length === 0) return;
    setState((current) => {
      const next = normalizeSelectedGroupIds(
        current.selectedGroupIds,
        groupIdsRef.current,
        current.range
      );
      if (sameIds(next, current.selectedGroupIds)) return current;
      return { ...current, selectedGroupIds: next };
    });
  }, [groupKey, state.restored]);

  const update = useCallback((patch: Partial<EvolutionSelectors>) => {
    setState((current) => ({ ...current, ...patch }));
  }, []);

  const setRange = useCallback(
    (range: EvolutionRange) => update({ range }),
    [update]
  );
  const setSelectedGroupIds = useCallback((selectedGroupIds: number[]) => {
    setState((current) => ({
      ...current,
      selectedGroupIds: normalizeSelectedGroupIds(
        selectedGroupIds,
        groupIdsRef.current,
        current.range
      ),
    }));
  }, []);
  const setChartMode = useCallback(
    (chartMode: EvolutionChartMode) => update({ chartMode }),
    [update]
  );
  const setHeatmapDimension = useCallback(
    (heatmapDimension: EvolutionHeatmapDimension) =>
      update({ heatmapDimension }),
    [update]
  );
  const setCalendarMode = useCallback(
    (calendarMode: EvolutionCalendarMode) => update({ calendarMode }),
    [update]
  );
  const setTopLimit = useCallback(
    (topLimit: EvolutionTopLimit) => update({ topLimit }),
    [update]
  );
  const setTopLabelMode = useCallback(
    (topLabelMode: EvolutionTopLabelMode) => update({ topLabelMode }),
    [update]
  );
  const applyLastRange = useCallback((range: EvolutionRange) => {
    setState((current) => ({
      ...current,
      range,
      selectedGroupIds: lastRangeGroupIds(groupIdsRef.current, range),
    }));
  }, []);

  return {
    range: state.range,
    selectedGroupIds: state.selectedGroupIds,
    chartMode: state.chartMode,
    heatmapDimension: state.heatmapDimension,
    calendarMode: state.calendarMode,
    topLimit: state.topLimit,
    topLabelMode: state.topLabelMode,
    restored: state.restored,
    setRange,
    setSelectedGroupIds,
    setChartMode,
    setHeatmapDimension,
    setCalendarMode,
    setTopLimit,
    setTopLabelMode,
    applyLastRange,
  };
};
