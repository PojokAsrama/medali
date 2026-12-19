import type { SentFile } from "@/files/file-check";
import type { FileStore } from "@/files/file-store";
import { keepFile } from "@/files/keep-file";
import { PICTURE_FOLDER, PICTURE_RULE } from "./poster-picture";

/**
 * Keeps a checked picture and gives its key. A storage that fails or
 * cannot be reached is not an error to pass on: the answer is null, and
 * the cause is logged.
 */
export async function keepPicture(
  store: FileStore,
  picture: SentFile,
): Promise<string | null> {
  try {
    const kept = await keepFile(store, PICTURE_FOLDER, picture, PICTURE_RULE);
    if (kept.ok) return kept.key;
    throw new Error(`A checked picture was refused: ${kept.fault}.`);
  } catch (error) {
    console.error("The picture of a poster was not kept.", error);
    return null;
  }
}

/**
 * Removes a picture no poster has any more. When the storage fails here
 * what was saved stands: the picture stays, unreachable by anyone, and
 * the log says which one.
 */
export async function dropPicture(
  store: FileStore | null,
  key: string | null,
): Promise<void> {
  if (store === null || key === null) return;
  try {
    await store.remove(key);
  } catch (error) {
    console.error(`The kept picture ${key} has no poster.`, error);
  }
}
