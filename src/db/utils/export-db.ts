import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SQLite from 'expo-sqlite';
import Constants from 'expo-constants';
import { Directory, File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { reloadAppAsync } from 'expo';
import { Platform } from 'react-native';

import migrateDb from '@/src/db/migration';
import { repairSavingsInitialOrder } from '@/src/db/migrations/0029_savings_initial_order';
import { withExclusiveTransaction } from '@/src/db/transaction';
import { useDashboardLayout } from '@/src/dashboard/store';
import { useFeatures } from '@/src/features';
import { useBalanceMode } from '@/src/hooks/useBalanceMode';
import { useRecordDefaults } from '@/src/hooks/useRecordDefaults';
import { useConfigs } from '@/src/hooks/useConfigs';
import { useSummaryMode } from '@/src/hooks/useSummaryMode';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { importCategoryImage, readCategoryImage } from '../categoryIcons';
import {
  importRecordImage,
  readRecordImage,
  sweepRecordImages,
} from '../recordImages';
import { APP_SCHEMA } from '../schema';
import {
  buildBackupArchive,
  readBackupFile,
  type BackupArchiveIcon,
  type BackupArchiveRecordImage,
} from './backup-archive';
import {
  createBackupSql,
  parseBackupMetadata,
  type BackupSettings,
} from './backup';
import { validateSqlDump } from './sql-dump';

const LAST_BACKUP_KEY = 'lastImportBackupUri';

const ZIP_MIME = 'application/zip';

const BACKUP_MIME_TYPES = [
  ZIP_MIME,
  'application/x-zip-compressed',
  'application/x-sql',
  'text/plain',
];

const appVersion = () => Constants.expoConfig?.version ?? 'unknown';

const timestampName = (prefix: string, extension: 'sql' | 'zip'): string => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `${prefix}-${timestamp}.${extension}`;
};

const writeTextFile = async (
  directory: Directory,
  fileName: string,
  text: string
): Promise<File> => {
  const file = new File(directory, fileName);
  await file.write(text);
  return file;
};

const writeBinaryFile = async (
  directory: Directory,
  fileName: string,
  bytes: Uint8Array
): Promise<File> => {
  const file = new File(directory, fileName);
  await file.write(bytes);
  return file;
};

const pickBackupFile = async (): Promise<Uint8Array | null> => {
  if (Platform.OS === 'web') {
    const result = await DocumentPicker.getDocumentAsync({
      type: BACKUP_MIME_TYPES,
    });

    if (result.canceled || !result.assets) return null;

    const selectedFile = result.assets[0].file;
    if (!selectedFile) throw new Error('No se pudo leer el archivo seleccionado');

    return new Uint8Array(await selectedFile.arrayBuffer());
  }

  const result = await File.pickFileAsync({ mimeTypes: BACKUP_MIME_TYPES });

  if (result.canceled) return null;
  return result.result.bytes();
};

const pickSaveDirectory = async (): Promise<Directory | null> => {
  try {
    return await Directory.pickDirectoryAsync();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/cancel/i.test(message)) return null;
    throw error;
  }
};

const collectSettings = async (): Promise<BackupSettings> => {
  const keys = await AsyncStorage.getAllKeys();
  if (keys.length === 0) return {};
  const pairs = await AsyncStorage.multiGet(
    keys.filter((key) => key !== LAST_BACKUP_KEY)
  );
  return Object.fromEntries(
    pairs.filter((entry): entry is [string, string] => entry[1] != null)
  );
};

const applySettings = async (settings?: BackupSettings) => {
  if (!settings || Object.keys(settings).length === 0) return;
  await AsyncStorage.multiSet(Object.entries(settings));
  await useConfigs.getState().loadConfigs();
  await useSummaryMode.getState().load();
  await useBalanceMode.getState().load();
  await useFeatures.getState().reload();
  await useRecordDefaults.getState().reload();
  await useDashboardLayout.getState().reload();
};

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** Collects the icon files referenced by active categories. */
const collectCategoryIcons = async (
  db: SQLite.SQLiteDatabase
): Promise<BackupArchiveIcon[]> => {
  const table = APP_SCHEMA.Categories.sqlName;
  const rows = await db.getAllAsync<{ file: string | null }>(
    `SELECT icon_value AS file FROM "${table}" WHERE deleted_at IS NULL AND icon_kind = 'image' AND icon_value IS NOT NULL;`
  );

  const icons: BackupArchiveIcon[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const file = row.file;
    if (!file || seen.has(file)) continue;
    seen.add(file);
    try {
      const bytes = await readCategoryImage(file);
      if (!bytes) {
        console.warn(`[backup] Imagen de categoría ausente: ${file}`);
        continue;
      }
      icons.push({ name: file, bytes });
    } catch (error) {
      console.warn(`[backup] No se pudo leer la imagen ${file}:`, error);
    }
  }
  return icons;
};

/** Collects the image files referenced by active records. */
const collectRecordImages = async (
  db: SQLite.SQLiteDatabase
): Promise<BackupArchiveRecordImage[]> => {
  const table = APP_SCHEMA.RecordImages.sqlName;
  const recordsTable = APP_SCHEMA.Records.sqlName;
  const rows = await db.getAllAsync<{ file: string | null }>(
    `SELECT i.file_name AS file FROM "${table}" i
     JOIN "${recordsTable}" r ON r.id = i.record_id
     WHERE i.deleted_at IS NULL AND r.deleted_at IS NULL AND i.file_name IS NOT NULL;`
  );

  const images: BackupArchiveRecordImage[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const file = row.file;
    if (!file || seen.has(file)) continue;
    seen.add(file);
    try {
      const bytes = await readRecordImage(file);
      if (!bytes) {
        console.warn(`[backup] Imagen de registro ausente: ${file}`);
        continue;
      }
      images.push({ name: file, bytes });
    } catch (error) {
      console.warn(`[backup] No se pudo leer la imagen ${file}:`, error);
    }
  }
  return images;
};

/** Deletes image files no active row references, keeping the folder bounded. */
const sweepOrphanRecordImages = async (db: SQLite.SQLiteDatabase) => {
  try {
    const table = APP_SCHEMA.RecordImages.sqlName;
    const recordsTable = APP_SCHEMA.Records.sqlName;
    const rows = await db.getAllAsync<{ file: string | null }>(
      `SELECT i.file_name AS file FROM "${table}" i
       JOIN "${recordsTable}" r ON r.id = i.record_id
       WHERE i.deleted_at IS NULL AND r.deleted_at IS NULL AND i.file_name IS NOT NULL;`
    );
    const active = rows
      .map((row) => row.file)
      .filter((file): file is string => Boolean(file));
    const removed = sweepRecordImages(active);
    if (removed.length > 0) {
      console.warn(`[backup] Imágenes huérfanas eliminadas: ${removed.length}`);
    }
  } catch (error) {
    console.warn('[backup] No se pudieron limpiar las imágenes de registros:', error);
  }
};

const createBackupArchiveBytes = async (
  db: SQLite.SQLiteDatabase
): Promise<Uint8Array> => {
  const settings = await collectSettings();
  const sql = await createBackupSql(db, appVersion(), settings);
  const icons = await collectCategoryIcons(db);
  const recordImages = await collectRecordImages(db);
  await sweepOrphanRecordImages(db);
  return buildBackupArchive({ sql, icons, recordImages });
};

/** Writes a complete SQL dump to app storage and returns its URI. */
const writeBackupDump = async (db: SQLite.SQLiteDatabase): Promise<string> => {
  const settings = await collectSettings();
  const sqlDump = await createBackupSql(db, appVersion(), settings);
  const file = await writeTextFile(
    Paths.document,
    timestampName('backup-before-import', 'sql'),
    sqlDump
  );
  return file.uri;
};

/**
 * Creates the mandatory backup before an AI import and stores its URI as the
 * `lastImportBackupUri` pointer used by “Restaurar respaldo previo”.
 */
export const createPreImportBackup = async (
  db: SQLite.SQLiteDatabase
): Promise<string> => {
  const uri = await writeBackupDump(db);
  await AsyncStorage.setItem(LAST_BACKUP_KEY, uri);
  return uri;
};

export const useDBExport = function () {
  const db = SQLite.useSQLiteContext();
  const { showToast } = useToast();
  const { t } = useLanguage();

  /** Writes the pre-import backup to app storage so it survives cache cleanup. */
  const createBackup = async (db: SQLite.SQLiteDatabase): Promise<string> =>
    writeBackupDump(db);

  const restoreSql = async (sqlContent: string) => {
    const metadata = parseBackupMetadata(sqlContent);
    validateSqlDump(sqlContent);

    // Keep a restorable copy before touching the current database.
    const backupUri = await createBackup(db);

    await db.execAsync('PRAGMA foreign_keys = OFF;');
    try {
      await withExclusiveTransaction(db, async (txn) => {
        const tables = await txn.getAllAsync<{ name: string }>(
          "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'expo_%';"
        );

        for (const table of tables) {
          await txn.execAsync(`DROP TABLE IF EXISTS "${table.name}";`);
        }

        await txn.execAsync(sqlContent);
      });
    } finally {
      await db.execAsync('PRAGMA foreign_keys = ON;');
    }

    // Normalize legacy dumps and create any missing canonical tables.
    await migrateDb(db);

    // Run the savings repair explicitly: an old dump may already be marked as
    // migrated but still carry the initial movement out of order.
    await repairSavingsInitialOrder(db);

    // Restore app settings (record type selection, modes, language, theme,
    // etc.). Old backups without settings remain valid.
    await applySettings(metadata?.settings);

    // Keep the pointer outside the settings snapshot so restoring an older
    // backup does not overwrite the path to the backup created just now.
    await AsyncStorage.setItem(LAST_BACKUP_KEY, backupUri);
  };

  /**
   * Copies the images of a restored ZIP backup. A failure only means that the
   * category falls back to its letter icon, so it never aborts the import.
   */
  const restoreCategoryIcons = async (icons: BackupArchiveIcon[]) => {
    for (const icon of icons) {
      try {
        await importCategoryImage(icon.name, icon.bytes);
      } catch (error) {
        console.warn(`No se pudo restaurar la imagen ${icon.name}:`, error);
      }
    }
  };

  /**
   * Same tolerant restore for record images: a failure only leaves that
   * attachment missing and never aborts the import.
   */
  const restoreRecordImages = async (
    images: BackupArchiveRecordImage[]
  ) => {
    for (const image of images) {
      try {
        await importRecordImage(image.name, image.bytes);
      } catch (error) {
        console.warn(`No se pudo restaurar la imagen ${image.name}:`, error);
      }
    }
  };

  const exportDatabase = async () => {
    try {
      const bytes = await createBackupArchiveBytes(db);
      const archiveFile = await writeBinaryFile(
        Paths.cache,
        timestampName('pockettool-backup', 'zip'),
        bytes
      );

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(archiveFile.uri, { mimeType: ZIP_MIME });
        showToast({
          title: t('settings.export'),
          message: t('settings.exportReady'),
          type: 'success',
        });
      } else {
        showToast({
          title: t('settings.export'),
          message: archiveFile.uri,
          type: 'success',
          duration: 6000,
        });
      }
    } catch (error) {
      console.error('Error al exportar:', error);
      showToast({
        title: t('settings.export'),
        message: `${t('settings.exportError')}\n${getErrorMessage(error)}`,
        type: 'error',
        duration: 6000,
      });
    }
  };

  const saveDatabase = async () => {
    try {
      const directory = await pickSaveDirectory();
      if (!directory) return;

      const bytes = await createBackupArchiveBytes(db);
      const file = directory.createFile(
        timestampName('pockettool-backup', 'zip'),
        ZIP_MIME
      );
      await file.write(bytes);

      showToast({
        title: t('settings.saveToDevice'),
        message: t('settings.exportSaved'),
        type: 'success',
      });
    } catch (error) {
      console.error('Error al guardar:', error);
      showToast({
        title: t('settings.saveToDevice'),
        message: `${t('settings.exportError')}\n${getErrorMessage(error)}`,
        type: 'error',
        duration: 6000,
      });
    }
  };

  const importDatabase = async () => {
    try {
      const bytes = await pickBackupFile();
      if (bytes === null) return;

      // Validate and extract before touching the database.
      const backup = readBackupFile(bytes);

      await restoreSql(backup.sql);
      if (backup.kind === 'zip') {
        await restoreCategoryIcons(backup.icons);
        await restoreRecordImages(backup.recordImages);
      }
      await sweepOrphanRecordImages(db);

      showToast({
        title: t('settings.import'),
        message: t('settings.importSuccess'),
        type: 'success',
        duration: 7000,
      });
    } catch (error) {
      console.error('Error al importar:', error);
      showToast({
        title: t('settings.import'),
        message: `${t('settings.importError')}\n${getErrorMessage(error)}`,
        type: 'error',
        duration: 7000,
      });
    }
  };

  const restorePreviousBackup = async () => {
    try {
      const uri = await AsyncStorage.getItem(LAST_BACKUP_KEY);
      if (!uri) {
        showToast({
          message: t('settings.previousBackupMissing'),
          type: 'warning',
        });
        return;
      }

      const file = new File(uri);
      if (!file.exists) {
        showToast({
          message: t('settings.previousBackupMissing'),
          type: 'warning',
        });
        return;
      }

      await restoreSql(await file.text());
      showToast({
        title: t('settings.restorePrevious'),
        message: t('settings.previousBackupRestored'),
        type: 'success',
        duration: 7000,
      });
    } catch (error) {
      console.error('Error al restaurar el respaldo previo:', error);
      showToast({
        title: t('settings.restorePrevious'),
        message: `${t('settings.importError')}\n${getErrorMessage(error)}`,
        type: 'error',
        duration: 7000,
      });
    }
  };

  const restartApp = async () => {
    try {
      await reloadAppAsync('Backup restored');
    } catch (error) {
      showToast({
        message: getErrorMessage(error),
        type: 'error',
      });
    }
  };

  return {
    exportDatabase,
    saveDatabase,
    importDatabase,
    restorePreviousBackup,
    restartApp,
  };
};
