import { connect } from "@/db/connect";
import { noteFilesEmptied, startWaitsForFiles } from "@/db/deploy-start";
import { samplePosterPicturesAdded } from "@/db/seed-announcements";
import { samplePhotosAdded } from "@/db/seed-attendance-photos";
import { samplePapersAdded } from "@/db/seed-clarification-papers";
import { sampleCleaningPhotosAdded } from "@/db/seed-cleaning-photos";
import { sampleDamagePhotosAdded } from "@/db/seed-damage-photos";
import { sampleDeparturePhotosAdded } from "@/db/seed-departure-photos";
import { sampleLeaveAttachmentsAdded } from "@/db/seed-leave-attachments";
import { sampleReturnPhotosAdded } from "@/db/seed-return-photos";
import { sampleRequestPhotosAdded } from "@/db/seed-siku-request-photos";
import { removeDueActivityPictures } from "@/features/activities/remove-activity-pictures";
import { removeDueLeavePictures } from "@/features/dorm/remove-leave-pictures";
import {
  currentStage,
  deployBranch,
  readFileStorageSettings,
  readSetting,
} from "@/settings";
import { deployFiles } from "./deploy-files";
import { fileStorage } from "./file-storage";
import { ensureBucket, objectStore } from "./object-store";

/**
 * The file storage step of a Vercel build, or of a start of the Render
 * preview, after its database step. It fails loudly.
 */
async function deploy(): Promise<string> {
  const settings = readFileStorageSettings();
  const store = settings ? objectStore(settings) : null;
  const connection = connect(readSetting("DATABASE_URL"));
  try {
    const emptied = await deployFiles(
      store,
      currentStage(),
      deployBranch(),
      {
        waitsForFiles: () => startWaitsForFiles(connection.db),
        noteFilesEmptied: () => noteFilesEmptied(connection.db),
      },
      () => (settings ? ensureBucket(settings) : Promise.resolve()),
    );
    // Only after the step above, which refuses anywhere but a preview: the
    // sample attendance of a database that was started over has no photo
    // yet, and one that kept its data has none left without. The same
    // goes for the papers of the sample clarifications, the pictures of
    // the sample leave requests, and the photos of the sample reports of
    // leaving the dorm and of a return from leave, of the sample requests for a SIKU gain and of the sample proofs of cleaning.
    const photos = await samplePhotosAdded(connection.db, fileStorage());
    const papers = await samplePapersAdded(connection.db, fileStorage());
    const returns = await sampleReturnPhotosAdded(connection.db, fileStorage());
    const departures = await sampleDeparturePhotosAdded(
      connection.db,
      fileStorage(),
    );
    const requests = await sampleRequestPhotosAdded(
      connection.db,
      fileStorage(),
    );
    const leaves = await sampleLeaveAttachmentsAdded(
      connection.db,
      fileStorage(),
    );
    const cleaning = await sampleCleaningPhotosAdded(
      connection.db,
      fileStorage(),
    );
    const damage = await sampleDamagePhotosAdded(connection.db, fileStorage());
    const posters = await samplePosterPicturesAdded(
      connection.db,
      fileStorage(),
    );
    // Last, so the sample leave that no longer needs its pictures loses
    // them as leave on the campus server does, and so do the sample
    // attendance and clarifications of Kegiatan karakter.
    const removed = await removeDueLeavePictures(connection.db, fileStorage());
    const activities = await removeDueActivityPictures(
      connection.db,
      fileStorage(),
      new Date(),
    );
    return `${emptied}\n${photos}\n${papers}\n${returns}\n${departures}\n${requests}\n${leaves}\n${cleaning}\n${damage}\n${posters}\n${removed}\n${activities}`;
  } finally {
    await connection.close();
  }
}

deploy()
  .then((done) => console.log(done))
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
