import { strToU8, zipSync } from 'fflate';

import {
  BACKUP_ARCHIVE_MAX_BYTES,
  BACKUP_ARCHIVE_MAX_ENTRIES,
  BackupArchiveError,
  buildBackupArchive,
  isBackupArchive,
  readBackupArchive,
  readBackupFile,
} from '../backup-archive';

const SQL = '-- POCKETTOOL_BACKUP {"formatVersion":1}\nCREATE TABLE "Categories" ("id" INTEGER);\n';

const bytesOf = (...values: number[]) => new Uint8Array(values);

describe('buildBackupArchive + readBackupArchive', () => {
  it('round-trips a backup without images', () => {
    const archive = buildBackupArchive({ sql: SQL });
    expect(isBackupArchive(archive)).toBe(true);

    const read = readBackupArchive(archive);
    expect(read.sql).toBe(SQL);
    expect(read.icons).toEqual([]);
    expect(read.recordImages).toEqual([]);
  });

  it('round-trips record images next to category icons', () => {
    const archive = buildBackupArchive({
      sql: SQL,
      icons: [{ name: 'cat-1-abc.png', bytes: bytesOf(1) }],
      recordImages: [
        { name: 'rec-2-def.jpg', bytes: bytesOf(2, 3) },
        { name: 'rec-1-abc.jpg', bytes: bytesOf(4) },
      ],
    });

    const read = readBackupArchive(archive);
    expect(read.icons.map((icon) => icon.name)).toEqual(['cat-1-abc.png']);
    expect(read.recordImages.map((image) => image.name)).toEqual([
      'rec-1-abc.jpg',
      'rec-2-def.jpg',
    ]);
    expect(Array.from(read.recordImages[1].bytes)).toEqual([2, 3]);
  });

  it('rejects an invalid record image name', () => {
    expect(() =>
      buildBackupArchive({
        sql: SQL,
        recordImages: [{ name: 'cat 1.heic', bytes: bytesOf(1) }],
      })
    ).toThrow(BackupArchiveError);
    const archive = zipSync({
      'backup.sql': strToU8(SQL),
      'record-images/../evil.jpg': bytesOf(1),
    });
    expect(() => readBackupArchive(archive)).toThrow(BackupArchiveError);
  });

  it('round-trips a backup with images', () => {
    const archive = buildBackupArchive({
      sql: SQL,
      icons: [
        { name: 'cat-2-def.png', bytes: bytesOf(4, 5, 6) },
        { name: 'cat-1-abc.jpg', bytes: bytesOf(1, 2, 3) },
      ],
    });

    const read = readBackupArchive(archive);
    expect(read.sql).toBe(SQL);
    expect(read.icons.map((icon) => icon.name)).toEqual([
      'cat-1-abc.jpg',
      'cat-2-def.png',
    ]);
    expect(Array.from(read.icons[0].bytes)).toEqual([1, 2, 3]);
    expect(Array.from(read.icons[1].bytes)).toEqual([4, 5, 6]);
  });

  it('rejects an image with an extension outside the whitelist', () => {
    const archive = zipSync({
      'backup.sql': strToU8(SQL),
      'category-icons/cat-1-abc.gif': bytesOf(1),
    });
    expect(() => readBackupArchive(archive)).toThrow(BackupArchiveError);
    expect(() => readBackupArchive(archive)).toThrow(/no permitido/i);
  });

  it('rejects zip-slip entries with ..', () => {
    const archive = zipSync({
      'backup.sql': strToU8(SQL),
      'category-icons/../evil.png': bytesOf(1),
    });
    expect(() => readBackupArchive(archive)).toThrow(BackupArchiveError);
  });

  it('rejects absolute and nested paths', () => {
    for (const entry of [
      '/etc/passwd.png',
      'category-icons//evil.png',
      'category-icons/sub/evil.png',
      'category-icons/C:\\evil.png',
    ]) {
      const archive = zipSync({
        'backup.sql': strToU8(SQL),
        [entry]: bytesOf(1),
      });
      expect(() => readBackupArchive(archive)).toThrow(BackupArchiveError);
    }
  });

  it('rejects unknown entries', () => {
    const archive = zipSync({
      'backup.sql': strToU8(SQL),
      'notes.txt': strToU8('hello'),
    });
    expect(() => readBackupArchive(archive)).toThrow(/Entrada no permitida/i);
  });

  it(`rejects more than ${BACKUP_ARCHIVE_MAX_ENTRIES} entries`, () => {
    const entries: Record<string, Uint8Array> = {
      'backup.sql': strToU8(SQL),
    };
    for (let index = 0; index < BACKUP_ARCHIVE_MAX_ENTRIES; index += 1) {
      entries[`category-icons/cat-${index}-a.png`] = bytesOf(0);
    }

    expect(() => readBackupArchive(zipSync(entries))).toThrow(
      new RegExp(`más de ${BACKUP_ARCHIVE_MAX_ENTRIES} entradas`, 'i')
    );
  });

  it('accepts exactly the maximum number of entries', () => {
    const entries: Record<string, Uint8Array> = {
      'backup.sql': strToU8(SQL),
    };
    for (let index = 0; index < BACKUP_ARCHIVE_MAX_ENTRIES - 1; index += 1) {
      entries[`category-icons/cat-${index}-a.png`] = bytesOf(0);
    }

    expect(readBackupArchive(zipSync(entries)).icons).toHaveLength(
      BACKUP_ARCHIVE_MAX_ENTRIES - 1
    );
  });

  it('rejects an archive larger than the size limit', () => {
    // Limit + 1 of zeros: compresses to a small zip but declares a huge
    // uncompressed size, so the guard rejects it before inflating.
    const archive = zipSync({
      'backup.sql': strToU8(SQL),
      'category-icons/cat-1-big.png': new Uint8Array(BACKUP_ARCHIVE_MAX_BYTES + 1),
    });
    expect(archive.length).toBeLessThan(BACKUP_ARCHIVE_MAX_BYTES);
    expect(() => readBackupArchive(archive)).toThrow(/límite de 64 MB/i);
  });

  it('rejects a corrupt zip with a clear error', () => {
    expect(() => readBackupArchive(bytesOf(0x50, 0x4b, 0x03, 0x04, 0, 0))).toThrow(
      BackupArchiveError
    );
    expect(() => readBackupArchive(strToU8('plain sql'))).toThrow(
      /no es un backup ZIP válido/i
    );
  });

  it('rejects an archive without backup.sql', () => {
    const archive = zipSync({
      'category-icons/cat-1-abc.png': bytesOf(1),
    });
    expect(() => readBackupArchive(archive)).toThrow(/no contiene backup.sql/i);
  });

  it('rejects an empty sql entry', () => {
    const archive = zipSync({ 'backup.sql': strToU8('   ') });
    expect(() => readBackupArchive(archive)).toThrow(/vacío/i);
  });

  it('builds without duplicate image entries', () => {
    const archive = buildBackupArchive({
      sql: SQL,
      icons: [
        { name: 'cat-1-abc.png', bytes: bytesOf(1) },
        { name: 'cat-1-abc.png', bytes: bytesOf(2) },
      ],
    });
    const read = readBackupArchive(archive);
    expect(read.icons).toHaveLength(1);
    expect(Array.from(read.icons[0].bytes)).toEqual([2]);
  });

  it('build rejects an invalid image name', () => {
    expect(() =>
      buildBackupArchive({
        sql: SQL,
        icons: [{ name: '../evil.png', bytes: bytesOf(1) }],
      })
    ).toThrow(BackupArchiveError);
  });
});

describe('readBackupFile', () => {
  it('keeps plain .sql dumps on the legacy path', () => {
    expect(readBackupFile(strToU8(SQL))).toEqual({ kind: 'sql', sql: SQL });
  });

  it('detects and extracts zip backups', () => {
    const archive = buildBackupArchive({
      sql: SQL,
      icons: [{ name: 'cat-1-abc.png', bytes: bytesOf(7) }],
    });
    const read = readBackupFile(archive);
    expect(read.kind).toBe('zip');
    expect(read.sql).toBe(SQL);
    if (read.kind === 'zip') {
      expect(read.icons).toHaveLength(1);
      expect(read.recordImages).toEqual([]);
    }
  });

  it('rejects empty files', () => {
    expect(() => readBackupFile(new Uint8Array())).toThrow(/vacío/i);
  });
});
