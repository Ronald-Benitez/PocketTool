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
import {
  createBackupSql,
  parseBackupMetadata,
  type BackupSettings,
} from './backup';
import { validateSqlDump } from './sql-dump';

const LAST_BACKUP_KEY = 'lastImportBackupUri';

const appVersion = () => Constants.expoConfig?.version ?? 'unknown';

const writeDumpFile = (
  fileName: string,
  sqlDump: string,
  directory: Directory = Paths.cache
): File => {
  const file = new File(directory, fileName);
  file.write(sqlDump);
  return file;
};

const timestampName = (prefix: string) => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `${prefix}-${timestamp}.sql`;
};

const pickSqlFile = async (): Promise<string | null> => {
  if (Platform.OS === 'web') {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/x-sql', 'text/plain'],
    });

    if (result.canceled || !result.assets) return null;

    const selectedFile = result.assets[0].file;
    if (!selectedFile) throw new Error('No se pudo leer el archivo seleccionado');

    return selectedFile.text();
  }

  const result = await File.pickFileAsync({
    mimeTypes: ['application/x-sql', 'text/plain'],
  });

  if (result.canceled) return null;
  return result.result.text();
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

/** Writes a complete SQL dump to app storage and returns its URI. */
const writeBackupDump = async (
  db: SQLite.SQLiteDatabase
): Promise<string> => {
  const settings = await collectSettings();
  const sqlDump = await createBackupSql(db, appVersion(), settings);
  const file = writeDumpFile(
    timestampName('backup-before-import'),
    sqlDump,
    Paths.document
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

  const exportDatabase = async () => {
    try {
      const settings = await collectSettings();
      const sqlDump = await createBackupSql(db, appVersion(), settings);
      const dumpFile = writeDumpFile('backup.sql', sqlDump);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(dumpFile.uri);
        showToast({
          title: t('settings.export'),
          message: t('settings.exportReady'),
          type: 'success',
        });
      } else {
        showToast({
          title: t('settings.export'),
          message: dumpFile.uri,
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
      const settings = await collectSettings();
      const sqlDump = await createBackupSql(db, appVersion(), settings);
      const directory = await pickSaveDirectory();
      if (!directory) return;

      const file = directory.createFile(
        timestampName('pockettool-backup'),
        'application/x-sql'
      );
      file.write(sqlDump);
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
      const sqlContent = await pickSqlFile();
      if (sqlContent === null) return;

      await restoreSql(sqlContent);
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
