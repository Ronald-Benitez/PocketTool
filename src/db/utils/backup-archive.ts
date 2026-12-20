/**
 * Pure ZIP packaging for backups: `backup.sql` plus the category icon images
 * and the images attached to records.
 *
 * Uses `fflate` (plain JS) so no native zip module is needed. It is kept free of
 * `expo-file-system`/SQLite imports so it can be tested in Jest; callers read
 * and write the actual files.
 */
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

import { isCategoryIconImageName } from '../categoryIconFiles';
import { isRecordImageFileName } from '@/src/domain/records/images';

/** Name of the SQL dump entry inside a PocketTool backup archive. */
export const BACKUP_ARCHIVE_SQL_ENTRY = 'backup.sql';

/** Prefix of the category icon image entries inside a backup archive. */
export const BACKUP_ARCHIVE_ICONS_PREFIX = 'category-icons/';

/** Prefix of the record image entries inside a backup archive. */
export const BACKUP_ARCHIVE_RECORD_IMAGES_PREFIX = 'record-images/';

/** Maximum number of entries accepted in an imported archive. */
export const BACKUP_ARCHIVE_MAX_ENTRIES = 2000;

/** Maximum total (uncompressed) size accepted in an imported archive: 64 MB. */
export const BACKUP_ARCHIVE_MAX_BYTES = 64 * 1024 * 1024;

export type BackupArchiveIcon = {
  /** File name only, as stored in `Categories.icon_value`. */
  name: string;
  bytes: Uint8Array;
};

export type BackupArchiveRecordImage = {
  /** File name only, as stored in `RecordImages.file_name`. */
  name: string;
  bytes: Uint8Array;
};

export type BackupArchiveInput = {
  sql: string;
  icons?: readonly BackupArchiveIcon[];
  recordImages?: readonly BackupArchiveRecordImage[];
};

export type BackupArchiveContents = {
  sql: string;
  icons: BackupArchiveIcon[];
  recordImages: BackupArchiveRecordImage[];
};

export type BackupFileContents =
  | { kind: 'sql'; sql: string }
  | {
      kind: 'zip';
      sql: string;
      icons: BackupArchiveIcon[];
      recordImages: BackupArchiveRecordImage[];
    };

export class BackupArchiveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupArchiveError';
  }
}

const formatLimit = (bytes: number): string =>
  `${Math.round(bytes / (1024 * 1024))} MB`;

const tooManyEntries = (): BackupArchiveError =>
  new BackupArchiveError(
    `El backup tiene más de ${BACKUP_ARCHIVE_MAX_ENTRIES} entradas`
  );

const tooLarge = (): BackupArchiveError =>
  new BackupArchiveError(
    `El backup supera el límite de ${formatLimit(BACKUP_ARCHIVE_MAX_BYTES)}`
  );

/** True when the bytes start with a ZIP signature (`PK\x03\x04`, `PK\x05\x06` or `PK\x07\x08`). */
export const isBackupArchive = (bytes: Uint8Array): boolean => {
  if (bytes.length < 4) return false;
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return false;
  const third = bytes[2];
  const fourth = bytes[3];
  return (
    (third === 0x03 && fourth === 0x04) ||
    (third === 0x05 && fourth === 0x06) ||
    (third === 0x07 && fourth === 0x08)
  );
};

/**
 * Only `backup.sql`, `category-icons/<valid image name>` and
 * `record-images/<valid image name>` are allowed. Rejects zip-slip entries
 * (`..`, `/`, `\`) and absolute paths.
 */
const assertArchiveEntryName = (name: string): void => {
  if (name === BACKUP_ARCHIVE_SQL_ENTRY) return;
  const prefix = name.startsWith(BACKUP_ARCHIVE_ICONS_PREFIX)
    ? BACKUP_ARCHIVE_ICONS_PREFIX
    : name.startsWith(BACKUP_ARCHIVE_RECORD_IMAGES_PREFIX)
      ? BACKUP_ARCHIVE_RECORD_IMAGES_PREFIX
      : null;
  if (!prefix) {
    throw new BackupArchiveError(`Entrada no permitida en el backup: ${name}`);
  }
  const file = name.slice(prefix.length);
  const validName =
    prefix === BACKUP_ARCHIVE_ICONS_PREFIX
      ? isCategoryIconImageName(file)
      : isRecordImageFileName(file);
  if (
    !file ||
    file.includes('/') ||
    file.includes('\\') ||
    file.includes('..') ||
    !validName
  ) {
    throw new BackupArchiveError(
      `Archivo de imagen no permitido en el backup: ${name}`
    );
  }
};

/**
 * Builds the backup ZIP in memory. Names and limits are validated here too so
 * the app never creates an archive it could not import back.
 */
export const buildBackupArchive = ({
  sql,
  icons = [],
  recordImages = [],
}: BackupArchiveInput): Uint8Array => {
  const entries: Record<string, Uint8Array> = {
    [BACKUP_ARCHIVE_SQL_ENTRY]: strToU8(sql),
  };

  for (const icon of icons) {
    if (!isCategoryIconImageName(icon.name)) {
      throw new BackupArchiveError(
        `Nombre de imagen inválido para el backup: ${String(icon.name)}`
      );
    }
    entries[`${BACKUP_ARCHIVE_ICONS_PREFIX}${icon.name}`] = icon.bytes;
  }

  for (const image of recordImages) {
    if (!isRecordImageFileName(image.name)) {
      throw new BackupArchiveError(
        `Nombre de imagen inválido para el backup: ${String(image.name)}`
      );
    }
    entries[`${BACKUP_ARCHIVE_RECORD_IMAGES_PREFIX}${image.name}`] = image.bytes;
  }

  if (Object.keys(entries).length > BACKUP_ARCHIVE_MAX_ENTRIES) {
    throw tooManyEntries();
  }
  const total = Object.values(entries).reduce(
    (sum, bytes) => sum + bytes.length,
    0
  );
  if (total > BACKUP_ARCHIVE_MAX_BYTES) throw tooLarge();

  return zipSync(entries);
};

/**
 * Validates and extracts a backup ZIP. Throws `BackupArchiveError` for
 * corrupt archives, disallowed entries, too many entries or too much data.
 */
export const readBackupArchive = (
  bytes: Uint8Array
): BackupArchiveContents => {
  if (!isBackupArchive(bytes)) {
    throw new BackupArchiveError('El archivo no es un backup ZIP válido');
  }
  if (bytes.length > BACKUP_ARCHIVE_MAX_BYTES) throw tooLarge();

  let entries = 0;
  let declaredTotal = 0;
  let extracted: Record<string, Uint8Array>;

  try {
    extracted = unzipSync(bytes, {
      filter: (entry) => {
        entries += 1;
        if (entries > BACKUP_ARCHIVE_MAX_ENTRIES) throw tooManyEntries();
        assertArchiveEntryName(entry.name);
        declaredTotal += entry.originalSize;
        if (declaredTotal > BACKUP_ARCHIVE_MAX_BYTES) throw tooLarge();
        return true;
      },
    });
  } catch (error) {
    if (error instanceof BackupArchiveError) throw error;
    const detail = error instanceof Error ? error.message : String(error);
    throw new BackupArchiveError(
      `No se pudo leer el backup ZIP (archivo corrupto): ${detail}`
    );
  }

  const sqlBytes = extracted[BACKUP_ARCHIVE_SQL_ENTRY];
  if (!sqlBytes) {
    throw new BackupArchiveError(
      `El backup ZIP no contiene ${BACKUP_ARCHIVE_SQL_ENTRY}`
    );
  }
  const sql = strFromU8(sqlBytes);
  if (!sql.trim()) {
    throw new BackupArchiveError('El backup SQL está vacío');
  }

  const icons: BackupArchiveIcon[] = [];
  const recordImages: BackupArchiveRecordImage[] = [];
  let actualTotal = sqlBytes.length;
  for (const [name, data] of Object.entries(extracted)) {
    if (name === BACKUP_ARCHIVE_SQL_ENTRY) continue;
    actualTotal += data.length;
    if (name.startsWith(BACKUP_ARCHIVE_RECORD_IMAGES_PREFIX)) {
      recordImages.push({
        name: name.slice(BACKUP_ARCHIVE_RECORD_IMAGES_PREFIX.length),
        bytes: data,
      });
    } else {
      icons.push({
        name: name.slice(BACKUP_ARCHIVE_ICONS_PREFIX.length),
        bytes: data,
      });
    }
  }
  // Defense in depth against forged size headers.
  if (actualTotal > BACKUP_ARCHIVE_MAX_BYTES) throw tooLarge();

  icons.sort((a, b) => a.name.localeCompare(b.name));
  recordImages.sort((a, b) => a.name.localeCompare(b.name));
  return { sql, icons, recordImages };
};

/**
 * Reads either a backup ZIP or a plain `.sql` dump. A plain dump keeps the
 * legacy behavior; only ZIPs go through the archive validation.
 */
export const readBackupFile = (bytes: Uint8Array): BackupFileContents => {
  if (isBackupArchive(bytes)) {
    const { sql, icons, recordImages } = readBackupArchive(bytes);
    return { kind: 'zip', sql, icons, recordImages };
  }
  const sql = strFromU8(bytes);
  if (!sql.trim()) {
    throw new BackupArchiveError('El archivo está vacío');
  }
  return { kind: 'sql', sql };
};
