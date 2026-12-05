import { AiImportError } from './errors';

export type AiRefTarget = {
  table: string;
  id: number;
};

/** Builds a stable, human-readable ref such as `Groups:12`. */
export const refFor = (table: string, id: number): string => {
  if (
    !table ||
    !Number.isInteger(id) ||
    !Number.isFinite(id) ||
    id < 0
  ) {
    throw new AiImportError(
      'AI_REF_MISSING',
      `Cannot build a ref for ${table}:${String(id)}`
    );
  }
  return `${table}:${id}`;
};

/** Parses a ref such as `Groups:12`; returns null when it is not valid. */
export const parseRef = (ref: string): AiRefTarget | null => {
  if (typeof ref !== 'string') return null;
  const separator = ref.lastIndexOf(':');
  if (separator <= 0 || separator === ref.length - 1) return null;

  const table = ref.slice(0, separator);
  const rawId = ref.slice(separator + 1);
  if (!/^\d+$/.test(rawId)) return null;

  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 0) return null;
  return { table, id };
};

export const findDuplicateRefs = (refs: Iterable<string>): string[] => {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const ref of refs) {
    if (seen.has(ref)) duplicates.add(ref);
    else seen.add(ref);
  }
  return [...duplicates];
};

export const assertUniqueRefs = (refs: Iterable<string>): void => {
  const duplicates = findDuplicateRefs(refs);
  if (duplicates.length > 0) {
    throw new AiImportError(
      'AI_REF_DUPLICATE',
      `Duplicate refs: ${duplicates.join(', ')}`
    );
  }
};

/**
 * Small registry that keeps refs unique per file and lets importers resolve
 * a ref back to its table/id without exposing internal IDs in the contract.
 */
export class AiRefRegistry {
  private readonly targets = new Map<string, AiRefTarget>();
  private readonly refsByTarget = new Map<string, string>();

  add(table: string, id: number, ref: string = refFor(table, id)): string {
    const existing = this.targets.get(ref);
    if (existing && (existing.table !== table || existing.id !== id)) {
      throw new AiImportError(
        'AI_REF_DUPLICATE',
        `Ref ${ref} is used by ${existing.table}:${existing.id} and ${table}:${id}`
      );
    }

    this.targets.set(ref, { table, id });
    this.refsByTarget.set(`${table}:${id}`, ref);
    return ref;
  }

  has(ref: string): boolean {
    return this.targets.has(ref);
  }

  resolve(ref: string): AiRefTarget | null {
    return this.targets.get(ref) ?? null;
  }

  refFor(table: string, id: number): string | null {
    return this.refsByTarget.get(`${table}:${id}`) ?? null;
  }

  entries(): AiRefTarget[] {
    return [...this.targets.values()];
  }

  get size(): number {
    return this.targets.size;
  }
}

export const resolveRef = (
  registry: AiRefRegistry,
  ref: string
): AiRefTarget | null => registry.resolve(ref);
