const pad = (value: number, length = 2): string =>
  String(value).padStart(length, '0');

/** Local `YYYY-MM-DD` stamp used by AI export and prompt files. */
export const dateStamp = (now: number): string => {
  const date = new Date(now);
  return [
    pad(date.getFullYear(), 4),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-');
};

export const buildAiExportFileName = (
  now: number,
  extension: 'json' | 'md'
): string => `pockettool-datos-${dateStamp(now)}.${extension}`;

export const buildAgentPromptFileName = (now: number): string =>
  `pockettool-agente-${dateStamp(now)}.md`;
