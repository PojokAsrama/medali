import type { FileStore } from "./file-store";

/**
 * Removes files from the storage, and says whether all went. A storage
 * that fails is not an error to pass on: the files stay marked for the
 * next start of the app, and the cause is logged under `failure`, which
 * names no person and no key.
 */
export async function removedFromStorage(
  store: FileStore,
  keys: string[],
  failure: string,
): Promise<boolean> {
  try {
    await Promise.all(keys.map((key) => store.remove(key)));
    return true;
  } catch (error) {
    console.error(failure, error);
    return false;
  }
}
