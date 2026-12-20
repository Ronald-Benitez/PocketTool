import { useSQLiteContext } from 'expo-sqlite';

import { ORM, useORM } from '@/src/orm';
import { withExclusiveTransaction } from '@/src/db/transaction';
import { DatabaseMappedError, mapDatabaseError } from '@/src/db/errors';
import { MAX_RECORD_IMAGES } from '@/src/domain/records/images';
import { recordImageInputSchema } from '@/src/validation/entities';
import type { RecordImage } from '@/src/interfaces/schema';

export type RecordImageAttachment = {
  id: number;
  recordId: number;
  fileName: string;
  createdAt: number | null;
};

const toAttachment = (row: RecordImage): RecordImageAttachment => ({
  id: row.id as number,
  recordId: row.record_id,
  fileName: row.file_name,
  createdAt: row.created_at ?? null,
});

/** Oldest first, with the id as a stable tiebreaker. */
const sortAttachments = (
  a: RecordImageAttachment,
  b: RecordImageAttachment
): number => (a.createdAt ?? 0) - (b.createdAt ?? 0) || a.id - b.id;

export const useRecordImagesRepository = () => {
  const db = useSQLiteContext();
  const imagesOrm = useORM('RecordImages');

  const listByRecord = async (
    recordId: number
  ): Promise<RecordImageAttachment[]> => {
    try {
      const rows = (await imagesOrm
        .where('record_id', recordId)
        .getAll()) as RecordImage[];
      return rows.map(toAttachment).sort(sortAttachments);
    } catch (error) {
      throw mapDatabaseError(error, 'Could not load record images');
    }
  };

  /**
   * Inserts the rows for already-copied files in one transaction. The record
   * must exist and the per-record limit is enforced here too, as a last line
   * of defense behind the UI.
   */
  const addMany = async (
    recordId: number,
    fileNames: readonly string[]
  ): Promise<RecordImageAttachment[]> => {
    if (fileNames.length === 0) return [];
    try {
      return await withExclusiveTransaction(db, async (txn) => {
        const records = new ORM(txn, 'Records');
        const images = new ORM(txn, 'RecordImages');

        const record = await records.getById(recordId);
        if (!record) {
          throw new DatabaseMappedError(
            'DB_FOREIGN_KEY',
            `El registro ${recordId} no existe`
          );
        }

        const current = (await images
          .where('record_id', recordId)
          .getAll()) as RecordImage[];
        if (current.length + fileNames.length > MAX_RECORD_IMAGES) {
          throw new DatabaseMappedError(
            'DB_UNKNOWN',
            `No se pueden adjuntar más de ${MAX_RECORD_IMAGES} imágenes a un registro`
          );
        }

        const saved: RecordImageAttachment[] = [];
        for (const fileName of fileNames) {
          const input = recordImageInputSchema.parse({
            record_id: recordId,
            file_name: fileName,
          });
          const id = await images.insert(input);
          const row = (await images.getById(id)) as RecordImage | null;
          if (row) saved.push(toAttachment(row));
        }
        return saved.sort(sortAttachments);
      });
    } catch (error) {
      throw mapDatabaseError(error, 'Could not save record images');
    }
  };

  const softDelete = async (id: number): Promise<void> => {
    try {
      await imagesOrm.delete(id);
    } catch (error) {
      throw mapDatabaseError(error, 'Could not remove record image');
    }
  };

  const softDeleteByRecord = async (recordId: number): Promise<void> => {
    try {
      await imagesOrm.deleteWhere('record_id', recordId);
    } catch (error) {
      throw mapDatabaseError(error, 'Could not remove record images');
    }
  };

  return { listByRecord, addMany, softDelete, softDeleteByRecord };
};
