import type { ComponentType, ReactNode } from 'react';

import type {
  ChartKind,
  ChartSpec,
  ChartValueFormat,
} from '@/src/domain/charts/types';

export type ChartTooltipEntry = {
  seriesKey: string;
  seriesLabel: string;
  value: number;
  color: string;
  /** Real value when the plotted value is normalized. */
  secondaryValue?: number | null;
  secondaryFormat?: ChartValueFormat;
  secondaryUnit?: string | null;
};

export type ChartActivePoint = {
  key: string;
  seriesKey: string;
  seriesLabel: string;
  label: string;
  value: number;
  x: number;
  y: number;
  color: string;
  /** All series at the same x/category, when available. */
  entries?: ChartTooltipEntry[];
};

export type ChartXLabelRenderArgs = {
  label: string | number;
  /** X label already formatted for the axis (before truncation). */
  text: string;
  x: number;
  y: number;
  index: number;
  /** Degrees the default text label would rotate; 0 when it fits. */
  rotation: number;
};

export type ChartXLabelRenderer = (
  args: ChartXLabelRenderArgs
) => ReactNode;

export type ChartRendererProps = {
  spec: ChartSpec;
  width: number;
  height: number;
  language: string;
  onPointPress: (point: ChartActivePoint) => void;
  activeKey?: string | null;
  /** Optional custom X label renderer, forwarded by renderers to ChartFrame. */
  renderXLabel?: ChartXLabelRenderer;
};

export type ChartRenderer = ComponentType<ChartRendererProps>;

export type ChartRendererRegistry = Record<ChartKind, ChartRenderer>;
