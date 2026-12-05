/**
 * Hotfix for savings charts: only the opening balance can adjust its date.
 * Every other movement remains read-only.
 */
export const canEditSavingMovementDate = (kind: string): boolean =>
  kind === 'initial';
