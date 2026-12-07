import type { activityFileRemoval } from "@/db/schema";
import { FILE_REMOVED } from "@/files/download-response";
import { removedFileWords } from "@/ui/removed-file";

/** Why an attendance photo or a clarification file was removed once no longer needed. */
export type PictureRemoval = (typeof activityFileRemoval.enumValues)[number];

const REMOVED_WORDS: Record<PictureRemoval, string> = {
  validated: "Foto dihapus setelah divalidasi",
  clarification_closed: "Foto dihapus setelah klarifikasi ditutup",
  clarification_decided: "Lampiran dihapus setelah klarifikasi diputuskan",
  // No screen shows the attendance of a removed schedule.
  schedule_removed: FILE_REMOVED,
};

/**
 * What a card or a row says where its photo or file was, once removed:
 * why, when it went once no longer needed, or when, when it went as old
 * proof. Null while it is kept.
 */
export function pictureRemovedWords(
  removedAt: Date | null,
  removedFor: PictureRemoval | null,
): string | null {
  if (removedAt === null) return null;
  if (removedFor === null) return removedFileWords(removedAt);
  return REMOVED_WORDS[removedFor];
}
