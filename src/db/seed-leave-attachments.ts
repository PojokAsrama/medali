import { and, eq, isNotNull, isNull } from "drizzle-orm";
import {
  LEAVE_ATTACHMENT_FOLDER,
  LEAVE_ATTACHMENT_RULE,
} from "@/features/dorm/leave-attachment";
import { JPEG } from "@/files/file-kinds";
import type { FileStore } from "@/files/file-store";
import { keepFile } from "@/files/keep-file";
import type { Database } from "./connect";
import { samplePhotoBytes } from "./sample-attendance-photo";
import { dormLeaves } from "./schema";

/** What a sample request with a picture says its picture is called. */
export const SAMPLE_ATTACHMENT_NAME = `lampiran-izin${JPEG.extension}`;

/**
 * The picture of a sample request as its row names it: the drawn
 * landscape, which has no person in it. The picture itself is kept by
 * the sample photos command.
 */
export function sampleAttachmentParts() {
  return {
    fileName: SAMPLE_ATTACHMENT_NAME,
    fileContentType: JPEG.contentType,
    fileSize: samplePhotoBytes().length,
  };
}

/** How many pictures are on their way to the file storage at a time. */
const AT_A_TIME = 8;

async function addSampleAttachment(
  db: Database,
  store: FileStore,
  leaveId: string,
): Promise<void> {
  const picture = { name: SAMPLE_ATTACHMENT_NAME, bytes: samplePhotoBytes() };
  const kept = await keepFile(
    store,
    LEAVE_ATTACHMENT_FOLDER,
    picture,
    LEAVE_ATTACHMENT_RULE,
  );
  if (!kept.ok) {
    throw new Error(`The sample leave picture was refused: ${kept.fault}.`);
  }
  await db
    .update(dormLeaves)
    .set({ fileKey: kept.key })
    .where(eq(dormLeaves.id, leaveId));
}

/**
 * Keeps the drawn sample picture for every request that names a picture
 * not kept yet, and says how many got one. That is the sample requests
 * alone: the picture a resident sends is kept before their request is
 * saved. A request whose picture was removed gets none again. Each gets a copy of its own. Run a second time it finds none
 * left. It is for sample data only, so it is never run on the campus
 * server.
 */
export async function addSampleLeaveAttachments(
  db: Database,
  store: FileStore,
): Promise<number> {
  const without = await db
    .select({ id: dormLeaves.id })
    .from(dormLeaves)
    .where(
      and(
        isNull(dormLeaves.fileKey),
        isNotNull(dormLeaves.fileName),
        isNull(dormLeaves.fileRemovedAt),
      ),
    );
  for (let first = 0; first < without.length; first += AT_A_TIME) {
    const together = without.slice(first, first + AT_A_TIME);
    await Promise.all(
      together.map(({ id }) => addSampleAttachment(db, store, id)),
    );
  }
  return without.length;
}

/**
 * Adds the sample leave pictures where there is a file storage, and says
 * in one line what was done. `store` is null while its settings are
 * empty: nothing is kept then, and the sample requests stay without
 * their pictures.
 */
export async function sampleLeaveAttachmentsAdded(
  db: Database,
  store: FileStore | null,
): Promise<string> {
  if (!store) {
    return "The file storage settings are empty; no sample leave picture is kept.";
  }
  const added = await addSampleLeaveAttachments(db, store);
  return `Sample leave pictures added: ${added}.`;
}
