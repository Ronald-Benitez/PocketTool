/**
 * Local storage for the images attached to a record.
 *
 * Only the file name lives in the database (`RecordImages.file_name`): the
 * absolute container path changes between installs/updates on iOS, so it is
 * resolved again from `Paths.document` on every access.
 */
import { Image } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import {
  buildRecordImageFileName,
  isRecordImageFileName,
  RECORD_IMAGE_EXTENSIONS,
  RECORD_IMAGE_QUALITY_OPTIONS,
  type RecordImageQuality,
} from '@/src/domain/records/images';

export const RECORD_IMAGES_DIRECTORY = 'record-images';

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const fail = (action: string, error: unknown): never => {
  throw new Error(`No se pudo ${action}: ${describeError(error)}`);
};

const assertRecordImageName = (file: string): string => {
  if (!isRecordImageFileName(file)) {
    throw new Error(`Nombre de imagen de registro inválido: ${String(file)}`);
  }
  return file;
};

const recordImagesDirectory = (): Directory =>
  new Directory(Paths.document, RECORD_IMAGES_DIRECTORY);

const ensureRecordImagesDirectory = (): Directory => {
  const directory = recordImagesDirectory();
  if (!directory.exists) {
    directory.create({ idempotent: true, intermediates: true });
  }
  return directory;
};

/** Absolute URI of an image file, resolved against the current container. */
export const recordImagePath = (file: string): string =>
  new File(recordImagesDirectory(), assertRecordImageName(file)).uri;

/** Whether the file exists. Never throws: callers always have an empty state. */
export const recordImageExists = (file: string): boolean => {
  if (!isRecordImageFileName(file)) return false;
  try {
    return new File(recordImagesDirectory(), file).exists;
  } catch {
    return false;
  }
};

const imageSize = (uri: string): Promise<{ width: number; height: number }> =>
  new Promise((resolve, reject) => {
    Image.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      (error) => reject(error)
    );
  });

const hasWhitelistedExtension = (source: string): boolean => {
  const match = /\.([a-z0-9]+)$/i.exec((source.split('?')[0] ?? '').trim());
  const extension = match?.[1]?.toLowerCase() ?? '';
  return (RECORD_IMAGE_EXTENSIONS as readonly string[]).includes(extension);
};

/**
 * Saves a picked image into the record-images directory and returns its file
 * name (never the absolute path). When the quality preset asks for it, the
 * image is resized to its longest side and re-encoded as JPEG first so a
 * backup never grows out of control.
 */
export const saveRecordImage = async (
  uri: string,
  quality: RecordImageQuality
): Promise<string> => {
  if (!uri) throw new Error('No se recibió la imagen del registro');
  try {
    const source = new File(uri);
    if (!source.exists) {
      throw new Error(`La imagen no existe: ${uri}`);
    }

    const option = RECORD_IMAGE_QUALITY_OPTIONS[quality];

    // `original` keeps already-supported files byte for byte.
    if (option.maxSide == null && hasWhitelistedExtension(source.name || uri)) {
      const name = buildRecordImageFileName(source.name || uri);
      await source.copy(new File(ensureRecordImagesDirectory(), name));
      return name;
    }

    const context = ImageManipulator.manipulate(uri);
    if (option.maxSide != null) {
      const { width, height } = await imageSize(uri);
      if (Math.max(width, height) > option.maxSide) {
        context.resize(
          width >= height ? { width: option.maxSide } : { height: option.maxSide }
        );
      }
    }
    const rendered = await context.renderAsync();
    const optimized = await rendered.saveAsync({
      compress: option.compress ?? 1,
      format: SaveFormat.JPEG,
    });

    const name = buildRecordImageFileName(optimized.uri);
    await new File(optimized.uri).copy(
      new File(ensureRecordImagesDirectory(), name)
    );
    try {
      new File(optimized.uri).delete();
    } catch {
      // Cache cleanup is best effort; the copy already succeeded.
    }
    return name;
  } catch (error) {
    return fail('guardar la imagen del registro', error);
  }
};

/** Writes an image restored from a backup archive, keeping its name. */
export const importRecordImage = async (
  file: string,
  bytes: Uint8Array
): Promise<void> => {
  try {
    const destination = new File(
      ensureRecordImagesDirectory(),
      assertRecordImageName(file)
    );
    await destination.write(bytes);
  } catch (error) {
    fail('restaurar la imagen del registro', error);
  }
};

/** Reads an image file, or `null` when it does not exist. */
export const readRecordImage = async (
  file: string
): Promise<Uint8Array | null> => {
  try {
    const target = new File(
      recordImagesDirectory(),
      assertRecordImageName(file)
    );
    if (!target.exists) return null;
    return await target.bytes();
  } catch (error) {
    return fail('leer la imagen del registro', error);
  }
};

export const deleteRecordImage = (file: string): void => {
  try {
    const target = new File(
      recordImagesDirectory(),
      assertRecordImageName(file)
    );
    if (target.exists) target.delete();
  } catch (error) {
    fail('borrar la imagen del registro', error);
  }
};

/**
 * Deletes every image file that no active record references and returns the
 * removed names. Called on backup export/restore to clean orphans left by
 * interrupted saves or deleted records.
 */
export const sweepRecordImages = (
  activeFiles: Iterable<string>
): string[] => {
  const active = new Set(activeFiles);
  const deleted: string[] = [];
  try {
    const directory = ensureRecordImagesDirectory();
    for (const entry of directory.list()) {
      if (!(entry instanceof File) || active.has(entry.name)) continue;
      entry.delete();
      deleted.push(entry.name);
    }
  } catch (error) {
    fail('limpiar las imágenes de registros', error);
  }
  return deleted;
};
