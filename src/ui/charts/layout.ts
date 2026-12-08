import { ellipsize } from './format';

const AXIS_FONT_SIZE = 10;
const CHAR_WIDTH_RATIO = 0.6;
const LABEL_GAP = 12;
const MIN_LEFT_PADDING = 48;
const MAX_LEFT_PADDING = 140;

export const estimateTextWidth = (
  text: string,
  fontSize = AXIS_FONT_SIZE
) => Array.from(text).length * fontSize * CHAR_WIDTH_RATIO;

/**
 * Reserves enough left padding for the longest Y-axis label without eating the
 * plot area. Both the frame and the renderers must use this so axes and points
 * stay aligned.
 */
export const resolveLeftPadding = (
  labels: string[],
  width: number,
  minimum = MIN_LEFT_PADDING
) => {
  const widest = labels.reduce(
    (max, label) => Math.max(max, estimateTextWidth(label)),
    0
  );
  const available = Math.max(minimum, widest + LABEL_GAP);
  return Math.min(available, MAX_LEFT_PADDING, Math.max(minimum, width * 0.4));
};

export const fitAxisLabel = (label: string, leftPadding: number) => {
  const maxChars = Math.max(
    1,
    Math.floor((leftPadding - LABEL_GAP) / (AXIS_FONT_SIZE * CHAR_WIDTH_RATIO))
  );
  return ellipsize(label, maxChars);
};
