import { eq, isNull } from "drizzle-orm";
import { daysAfter } from "@/academic-periods/days-after";
import {
  PICTURE_FILE_NAME,
  PICTURE_FOLDER,
  PICTURE_RULE,
} from "@/features/announcements/poster-picture";
import type { FileStore } from "@/files/file-store";
import { keepFile } from "@/files/keep-file";
import type { Database } from "./connect";
import { SAMPLE_ANNOUNCEMENTS } from "./sample-announcements";
import { samplePhotoBytes } from "./sample-attendance-photo";
import { announcementPosters } from "./schema";
import { listStudyPrograms } from "./study-programs";

/** Adds the sample posters around today, as the work of `by`. */
export async function addSampleAnnouncements(
  db: Database,
  today: string,
  by: string,
): Promise<void> {
  const at = new Date();
  const programs = new Map(
    (await listStudyPrograms(db)).map(({ id, name }) => [name, id]),
  );
  const idOf = (name: string): number => {
    const id = programs.get(name);
    if (id === undefined) throw new Error(`No study program ${name}.`);
    return id;
  };
  await db.insert(announcementPosters).values(
    SAMPLE_ANNOUNCEMENTS.map(
      ({ startsIn, endsIn, studyPrograms, ...poster }) => ({
        ...poster,
        startsOn: daysAfter(today, startsIn),
        endsOn: daysAfter(today, endsIn),
        studyProgramIds: studyPrograms.map(idOf),
        addedBy: by,
        addedAt: at,
        changedBy: by,
        changedAt: at,
      }),
    ),
  );
}

/**
 * Gives the drawn sample picture to every poster that has none, which are
 * the sample ones alone, and says in one line what was done. Run a second
 * time it finds none left. It is never run on the campus server.
 */
export async function samplePosterPicturesAdded(
  db: Database,
  store: FileStore | null,
): Promise<string> {
  if (store === null) {
    return "The file storage settings are empty; no sample poster picture is kept.";
  }
  const without = await db
    .select({ id: announcementPosters.id })
    .from(announcementPosters)
    .where(isNull(announcementPosters.pictureKey));
  const picture = { name: PICTURE_FILE_NAME, bytes: samplePhotoBytes() };
  for (const { id } of without) {
    const kept = await keepFile(store, PICTURE_FOLDER, picture, PICTURE_RULE);
    if (!kept.ok) {
      throw new Error(`The sample poster picture was refused: ${kept.fault}.`);
    }
    await db
      .update(announcementPosters)
      .set({ pictureKey: kept.key })
      .where(eq(announcementPosters.id, id));
  }
  return `Sample poster pictures added: ${without.length}.`;
}
