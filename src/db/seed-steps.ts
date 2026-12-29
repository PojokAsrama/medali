import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { FileStore } from "@/files/file-store";
import type { Stage } from "@/settings";
import { readDeployTarget } from "./deploy-target";
import { rebuildTables } from "./rebuild";
import { fillWithSampleData } from "./seed";
import { samplePosterPicturesAdded } from "./seed-announcements";
import { samplePhotosAdded } from "./seed-attendance-photos";
import { samplePapersAdded } from "./seed-clarification-papers";
import { sampleCleaningPhotosAdded } from "./seed-cleaning-photos";
import { sampleDamagePhotosAdded } from "./seed-damage-photos";
import { sampleDeparturePhotosAdded } from "./seed-departure-photos";
import { sampleLeaveAttachmentsAdded } from "./seed-leave-attachments";
import { checkSeedStage, checkSeedTarget } from "./seed-plan";
import { sampleReturnPhotosAdded } from "./seed-return-photos";
import { sampleRequestPhotosAdded } from "./seed-siku-request-photos";

/**
 * What the sample data command does, in order. Both checks come before
 * the tables are made again, so a refusal leaves the database as it was.
 */
export async function loadSampleData(
  db: PostgresJsDatabase,
  stage: Stage,
): Promise<string> {
  checkSeedStage(stage);
  const target = await readDeployTarget(db);
  checkSeedTarget(target.marker);
  await rebuildTables(db);
  await fillWithSampleData(db);
  return "Sample data loaded.";
}

/**
 * What the sample photos command does on a local computer, after the
 * sample data is in: it gives the sample attendance, the sample leave
 * requests, the sample reports of leaving the dorm and of a return from leave and the sample
 * requests for a SIKU gain and the sample proofs of cleaning their drawn pictures, and the sample
 * clarifications their drawn papers, and the sample posters their pictures. The previews get theirs from the
 * deploy step, and the campus server never does, whatever the computer
 * the command runs on says about itself. `store` is null while the file
 * storage settings are empty.
 */
export async function loadSamplePhotos(
  db: PostgresJsDatabase,
  store: FileStore | null,
  stage: Stage,
): Promise<string> {
  if (stage !== "local") {
    throw new Error(
      `Sample photos go with sample data, so they are refused here (${stage}).`,
    );
  }
  const target = await readDeployTarget(db);
  checkSeedTarget(target.marker);
  const photos = await samplePhotosAdded(db, store);
  const papers = await samplePapersAdded(db, store);
  const returns = await sampleReturnPhotosAdded(db, store);
  const departures = await sampleDeparturePhotosAdded(db, store);
  const requests = await sampleRequestPhotosAdded(db, store);
  const leaves = await sampleLeaveAttachmentsAdded(db, store);
  const cleaning = await sampleCleaningPhotosAdded(db, store);
  const damage = await sampleDamagePhotosAdded(db, store);
  const posters = await samplePosterPicturesAdded(db, store);
  return `${photos}\n${papers}\n${returns}\n${departures}\n${requests}\n${leaves}\n${cleaning}\n${damage}\n${posters}`;
}
