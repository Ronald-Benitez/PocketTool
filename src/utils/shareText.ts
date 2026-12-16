import * as Clipboard from 'expo-clipboard';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export type TextFileInput = {
  text: string;
  fileName: string;
  mimeType: string;
};

export type PickedTextFile = {
  name: string;
  text: string;
};

const isCanceled = (error: unknown): boolean => {
  const message = error instanceof Error ? error.message : String(error);
  return /cancel/i.test(message);
};

/** Writes the text to the cache and opens the system share sheet. */
export const shareTextFile = async ({
  text,
  fileName,
  mimeType,
}: TextFileInput): Promise<string> => {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device');
  }

  const file = new File(Paths.cache, fileName);
  await file.write(text);
  await Sharing.shareAsync(file.uri, {
    mimeType,
    dialogTitle: fileName,
  });
  return file.uri;
};

/** Copies plain text to the system clipboard. */
export const copyText = async (text: string): Promise<void> => {
  await Clipboard.setStringAsync(text);
};

/**
 * Asks the user for a destination directory and writes the text there.
 * Returns `null` when the user cancels the directory picker.
 */
export const saveTextToDevice = async ({
  text,
  fileName,
  mimeType,
}: TextFileInput): Promise<string | null> => {
  let directory: Directory;
  try {
    directory = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (isCanceled(error)) return null;
    throw error;
  }

  const file = directory.createFile(fileName, mimeType);
  await file.write(text);
  return file.uri;
};

/** Opens the system file picker and reads the selected text file. */
export const pickTextFile = async (
  mimeTypes: string[]
): Promise<PickedTextFile | null> => {
  const result = await File.pickFileAsync({ mimeTypes });
  if (result.canceled) return null;
  return {
    name: result.result.name,
    text: await result.result.text(),
  };
};
