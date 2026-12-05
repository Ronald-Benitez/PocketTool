export type AiExportRow = Record<string, unknown>;

export type AiIncludedIdSets =
  | Partial<Record<string, Set<number>>>
  | ReadonlyMap<string, Set<number>>;

const includedSet = (
  included: AiIncludedIdSets,
  table: string
): Set<number> | undefined => {
  if (included instanceof Map) return included.get(table);
  return (included as Partial<Record<string, Set<number>>>)[table];
};

const OWNER_TABLES: Record<string, string> = {
  fixed: 'Fixed',
  financing: 'Financings',
  saving: 'Savings',
  record: 'Records',
};

const asId = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(number) && number >= 0 ? number : null;
};

const ownerIsIncluded = (
  row: AiExportRow,
  included: AiIncludedIdSets
): boolean => {
  const table = OWNER_TABLES[String(row.owner_type ?? '')];
  const id = asId(row.owner_id);
  if (!table || id === null) return false;
  return includedSet(included, table)?.has(id) ?? false;
};

/**
 * Shared participants do not carry a group. When the export is filtered by
 * group, keep only participants whose owner was actually included.
 */
export const filterSharedParticipants = (
  rows: readonly AiExportRow[],
  included: AiIncludedIdSets
): AiExportRow[] => rows.filter((row) => ownerIsIncluded(row, included));

/**
 * Vehicle links are only meaningful when their record and vehicle entry are
 * part of the same exported subset.
 */
export const filterVehicleExpenseLinks = (
  rows: readonly AiExportRow[],
  included: AiIncludedIdSets
): AiExportRow[] =>
  rows.filter((row) => {
    const recordId = asId(row.record_id);
    if (
      recordId === null ||
      !(includedSet(included, 'Records')?.has(recordId) ?? false)
    ) {
      return false;
    }

    const fuelId = asId(row.fuel_entry_id);
    if (fuelId !== null) {
      return includedSet(included, 'VehicleFuelEntries')?.has(fuelId) ?? false;
    }

    const maintenanceId = asId(row.maintenance_id);
    if (maintenanceId !== null) {
      return (
        includedSet(included, 'VehicleMaintenance')?.has(maintenanceId) ??
        false
      );
    }

    return false;
  });

/**
 * Allocations also need their record and, when present, their financing
 * payment inside the exported subset.
 */
export const filterSharedAllocations = (
  rows: readonly AiExportRow[],
  included: AiIncludedIdSets
): AiExportRow[] =>
  rows.filter((row) => {
    if (!ownerIsIncluded(row, included)) return false;

    const recordId = asId(row.record_id);
    if (
      recordId === null ||
      !(includedSet(included, 'Records')?.has(recordId) ?? false)
    ) {
      return false;
    }

    const paymentId = asId(row.financing_payment_id);
    if (
      paymentId !== null &&
      !(includedSet(included, 'FinancingPayments')?.has(paymentId) ?? false)
    ) {
      return false;
    }

    return true;
  });
