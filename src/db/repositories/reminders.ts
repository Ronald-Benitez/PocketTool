import { useSQLiteContext } from 'expo-sqlite';
import { z } from 'zod';

import { useORM } from '@/src/orm';
import { mapDatabaseError } from '@/src/db/errors';
import type { Insertable, Reminder } from '@/src/interfaces/schema';
import {
  reminderInputSchema,
  reminderUpdateSchema,
} from '@/src/validation/entities';

const parseOrThrow = <T>(schema: z.ZodType<T>, value: unknown): T => {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw mapDatabaseError(result.error, 'Invalid reminder');
};

/**
 * Manual reminders. They never move money and never create `Records`; they only
 * feed the local notification engine and the Recordatorios section.
 */
export const useRemindersRepository = () => {
  const db = useSQLiteContext();
  const remindersOrm = useORM('Reminders');

  const fetchReminders = async (): Promise<Reminder[]> => {
    try {
      const rows = (await remindersOrm.getAll()) as Reminder[];
      return rows.sort(
        (a, b) =>
          Number(a.completed_at != null) - Number(b.completed_at != null) ||
          a.due_at - b.due_at ||
          (a.id ?? 0) - (b.id ?? 0)
      );
    } catch (cause) {
      throw mapDatabaseError(cause, 'No se pudieron cargar los recordatorios');
    }
  };

  const fetchPending = async (): Promise<Reminder[]> => {
    const rows = await fetchReminders();
    return rows.filter((row) => row.completed_at == null);
  };

  const saveReminder = async (
    input: z.infer<typeof reminderInputSchema> & { id?: number }
  ): Promise<number> => {
    const { id, ...values } = input;
    if (id !== undefined) {
      const payload = parseOrThrow(reminderUpdateSchema, values);
      try {
        await remindersOrm.update(id, payload);
        return id;
      } catch (cause) {
        throw mapDatabaseError(cause, 'No se pudo actualizar el recordatorio');
      }
    }

    const payload = parseOrThrow(reminderInputSchema, values);
    try {
      return await remindersOrm.insert(payload as Insertable<Reminder>);
    } catch (cause) {
      throw mapDatabaseError(cause, 'No se pudo crear el recordatorio');
    }
  };

  const completeReminder = async (id: number, completed: boolean) => {
    try {
      await remindersOrm.update(id, {
        completed_at: completed ? Date.now() : null,
      });
    } catch (cause) {
      throw mapDatabaseError(cause, 'No se pudo completar el recordatorio');
    }
  };

  const deleteReminder = async (id: number) => {
    try {
      await remindersOrm.delete(id);
    } catch (cause) {
      throw mapDatabaseError(cause, 'No se pudo eliminar el recordatorio');
    }
  };

  return {
    db,
    fetchReminders,
    fetchPending,
    saveReminder,
    completeReminder,
    deleteReminder,
  };
};

export default useRemindersRepository;
