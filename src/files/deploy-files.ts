import { deployPlanFor } from "@/db/deploy-plan";
import type { Stage } from "@/settings";
import {
  FILE_PLACES,
  filePlaceOf,
  makesOwnPlace,
  placePrefix,
} from "./file-places";
import type { FileStore } from "./file-store";

const PREVIEW_PLACES = [
  FILE_PLACES["pr-preview"],
  FILE_PLACES["main-preview"],
  FILE_PLACES["render-preview"],
];

/**
 * What the file storage step asks and notes about the database of the
 * preview of `main`, or of the Render preview: whether a start of it with
 * sample data still waits for its files to be emptied.
 */
export interface MainStarts {
  waitsForFiles(): Promise<boolean>;
  noteFilesEmptied(): Promise<void>;
}

/**
 * Removes every file one kind of preview keeps, and gives how many. Only
 * the previews' own places are ever emptied: named any other place,
 * such as that of the campus server, it refuses and removes nothing.
 */
export async function emptyPreviewFiles(
  store: FileStore,
  place: string,
): Promise<number> {
  if (!PREVIEW_PLACES.includes(place)) {
    throw new Error(
      `The files in ${place} are not those of a preview; refused to empty them.`,
    );
  }
  const keys = await store.list(placePrefix(place));
  for (const key of keys) {
    await store.remove(key);
  }
  return keys.length;
}

/**
 * The files of `main`, and those of the Render preview, go with the rows
 * that name them: they are emptied once for each start of their database,
 * and kept otherwise. The start is noted as done only after the files are
 * gone, so a deploy that failed here is made good by the next one.
 */
async function deployStartedFiles(
  store: FileStore,
  stage: "main-preview" | "render-preview",
  starts: MainStarts,
): Promise<string> {
  const whose = stage === "main-preview" ? "main" : "the Render preview";
  if (!(await starts.waitsForFiles())) return `Files of ${whose} kept.`;
  const removed = await emptyPreviewFiles(store, filePlaceOf(stage));
  await starts.noteFilesEmptied();
  return `Files of ${whose} emptied: ${removed} removed.`;
}

/**
 * What a Vercel build, or a start of the Render preview, does to the file
 * storage, decided the same way as for the database: a PR deploy starts
 * the PR previews' files over, as it starts their database over, and a
 * deploy of `main` or a start of the Render preview starts its files over
 * only when its database was started over. `store` is the whole
 * storage, or null while its settings are empty. Where the file storage
 * is the preview's own, `makePlace` makes the place for files first, so
 * the first start finds it; elsewhere it is made by hand.
 */
export async function deployFiles(
  store: FileStore | null,
  stage: Stage,
  branch: string | undefined,
  starts: MainStarts,
  makePlace: () => Promise<unknown> = async () => {},
): Promise<string> {
  const plan = deployPlanFor(stage, branch);
  if (!store) return "The file storage settings are empty; no file is kept.";
  if (makesOwnPlace(stage)) await makePlace();
  if (plan === "apply-table-changes") {
    return deployStartedFiles(store, "main-preview", starts);
  }
  if (plan === "reset-for-new-commit") {
    return deployStartedFiles(store, "render-preview", starts);
  }
  const removed = await emptyPreviewFiles(store, filePlaceOf(stage));
  return `PR preview files emptied: ${removed} removed.`;
}
