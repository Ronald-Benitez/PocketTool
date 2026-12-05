import {
  buildAgentPromptFileName,
  buildAiExportFileName,
  dateStamp,
} from '../aiFileNames';

const now = new Date(2026, 11, 5, 18, 30, 0, 0).getTime();

describe('AI file names', () => {
  it('uses local YYYY-MM-DD dates', () => {
    expect(dateStamp(now)).toBe('2026-12-05');
  });

  it('builds the export file name for each format', () => {
    expect(buildAiExportFileName(now, 'json')).toBe(
      'pockettool-datos-2026-12-05.json'
    );
    expect(buildAiExportFileName(now, 'md')).toBe(
      'pockettool-datos-2026-12-05.md'
    );
  });

  it('builds the agent prompt file name', () => {
    expect(buildAgentPromptFileName(now)).toBe(
      'pockettool-agente-2026-12-05.md'
    );
  });
});
