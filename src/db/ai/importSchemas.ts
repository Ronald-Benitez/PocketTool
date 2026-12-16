import { z } from 'zod';

const cents = z.number().int().finite();
const id = z.number().int().positive().nullable().optional();

/**
 * Catalogs and fixed commitments do not have validation schemas in
 * `src/validation/entities.ts`, so the AI importer owns a strict shape for
 * them.
 */
export const aiPaymentTypeSchema = z
  .object({
    payment_type_name: z.string().trim().min(1).max(120),
    payment_color: z.string().max(40).nullable().optional(),
  })
  .strict();

export const aiCategorySchema = z
  .object({
    category_name: z.string().trim().min(1).max(120),
  })
  .strict();

export const aiRecordTypeSchema = z
  .object({
    type_name: z.string().trim().min(1).max(120),
    effect: z.enum(['+', '-', '=']).optional(),
    record_color: z.string().max(40).nullable().optional(),
  })
  .strict();

export const aiFixedSchema = z
  .object({
    fixed_name: z.string().trim().min(1).max(160),
    fixed_amount: cents.nonnegative(),
    fixed_day: z.number().int().min(1).max(31),
    record_type_id: id,
    category_id: id,
    payment_method_id: id,
  })
  .strict();
