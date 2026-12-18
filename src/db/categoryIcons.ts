/**
 * Local storage for category icon images.
 *
 * Only the file name is ever stored in the database (`Categories.icon_value`):
 * the absolute container path changes between installs/updates on iOS, so it is
 * resolved again from `Paths.document` on every access.
 */
import { Directory, File, Paths } from 'expo-file-system';

import {
  buildCategoryIconImageName,
  isCategoryIconImageName,
  normalizeCategoryIconImageExtension,
} from './categoryIconFiles';

export const CATEGORY_ICONS_DIRECTORY = 'category-icons';

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const fail = (action: string, error: unknown): never => {
  throw new Error(`No se pudo ${action}: ${describeError(error)}`);
};

const assertCategoryImageName = (file: string): string => {
  if (!isCategoryIconImageName(file)) {
    throw new Error(`Nombre de imagen de categoría inválido: ${String(file)}`);
  }
  return file;
};

const categoryIconsDirectory = (): Directory =>
  new Directory(Paths.document, CATEGORY_ICONS_DIRECTORY);

const ensureCategoryIconsDirectory = (): Directory => {
  const directory = categoryIconsDirectory();
  if (!directory.exists) {
    directory.create({ idempotent: true, intermediates: true });
  }
  return directory;
};

/** Absolute URI of an icon file, resolved against the current container. */
export const categoryImagePath = (file: string): string =>
  new File(categoryIconsDirectory(), assertCategoryImageName(file)).uri;

/**
 * Whether the icon file exists. Never throws: it is used by the icon resolver,
 * which always falls back to the category name.
 */
export const categoryImageExists = (file: string): boolean => {
  if (!isCategoryIconImageName(file)) return false;
  try {
    return new File(categoryIconsDirectory(), file).exists;
  } catch {
    return false;
  }
};

/**
 * Copies a picked image into the icons directory with a unique name and
 * returns that name (never the absolute path).
 */
export const saveCategoryImage = async (uri: string): Promise<string> => {
  if (!uri) throw new Error('No se recibió la imagen del icono');
  try {
    const source = new File(uri);
    if (!source.exists) {
      throw new Error(`La imagen no existe: ${uri}`);
    }
    const extension = normalizeCategoryIconImageExtension(
      source.type || source.name || uri
    );
    const name = buildCategoryIconImageName(
      Date.now(),
      Math.random().toString(36).slice(2, 10),
      extension
    );
    const destination = new File(ensureCategoryIconsDirectory(), name);
    await source.copy(destination);
    return name;
  } catch (error) {
    return fail('guardar la imagen del icono', error);
  }
};

/** Writes an icon file restored from a backup archive, keeping its name. */
export const importCategoryImage = async (
  file: string,
  bytes: Uint8Array
): Promise<void> => {
  try {
    const destination = new File(
      ensureCategoryIconsDirectory(),
      assertCategoryImageName(file)
    );
    await destination.write(bytes);
  } catch (error) {
    fail('restaurar la imagen del icono', error);
  }
};

/** Reads an icon file, or `null` when it does not exist. */
export const readCategoryImage = async (
  file: string
): Promise<Uint8Array | null> => {
  try {
    const target = new File(categoryIconsDirectory(), assertCategoryImageName(file));
    if (!target.exists) return null;
    return await target.bytes();
  } catch (error) {
    return fail('leer la imagen del icono', error);
  }
};

export const deleteCategoryImage = (file: string): void => {
  try {
    const target = new File(categoryIconsDirectory(), assertCategoryImageName(file));
    if (target.exists) target.delete();
  } catch (error) {
    fail('borrar la imagen del icono', error);
  }
};

/**
 * Deletes every icon file that no active category references and returns the
 * removed names. Called when the category catalog opens to clean orphans left
 * by interrupted saves or old versions.
 */
export const sweepCategoryImages = (activeFiles: Iterable<string>): string[] => {
  const active = new Set(activeFiles);
  const deleted: string[] = [];
  try {
    const directory = ensureCategoryIconsDirectory();
    for (const entry of directory.list()) {
      if (!(entry instanceof File) || active.has(entry.name)) continue;
      entry.delete();
      deleted.push(entry.name);
    }
  } catch (error) {
    fail('limpiar las imágenes de iconos', error);
  }
  return deleted;
};
