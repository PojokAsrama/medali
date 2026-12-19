import { eq } from "drizzle-orm";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { samplePhotoBytes } from "@/db/sample-attendance-photo";
import {
  accounts,
  announcementPosters,
  students,
  studyPrograms,
} from "@/db/schema";
import type { SentFile } from "@/files/file-check";
import type { FileStore } from "@/files/file-store";
import { memoryStore } from "@/files/memory-store";
import type { PosterFields } from "./poster-input";

/* Made-up accounts and posters for the checks of Pengumuman. */

/** 10:00 on campus on 15 October 2913. */
export const AT = new Date("2913-10-15T03:00:00Z");
export const TODAY = "2913-10-15";

export const PICTURE: SentFile = {
  name: "poster.jpg",
  bytes: samplePhotoBytes(),
};

export const FIELDS: PosterFields = {
  title: "Poster Uji",
  category: "character_campaign",
  description: "Keterangan uji",
  startsOn: "2913-10-14",
  endsOn: "2913-10-20",
  audience: "all",
  cohortYears: [],
  studyProgramIds: [],
};

/** What is kept of `FIELDS`. */
export const KEPT = {
  title: FIELDS.title,
  category: FIELDS.category,
  description: FIELDS.description,
  startsOn: FIELDS.startsOn,
  endsOn: FIELDS.endsOn,
  cohortYears: [],
  studyProgramIds: [],
};

export const BROKEN_STORE: FileStore = {
  ...memoryStore(),
  async put() {
    throw new Error("The file storage cannot be reached.");
  },
};

export async function addActor(db: Database, roles: RoleId[]) {
  const [account] = await db
    .insert(accounts)
    .values({ name: `Akun Uji ${roles.join(" ")}` })
    .returning({ id: accounts.id });
  if (!account) throw new Error("The account was not added.");
  return { id: account.id, roles, studyProgramId: null, studentId: null };
}

export async function addProgram(db: Database, name: string) {
  const [program] = await db
    .insert(studyPrograms)
    .values({ name, code: name })
    .returning({ id: studyPrograms.id });
  if (!program) throw new Error("The study program was not added.");
  return program.id;
}

/** A student account with its record, in an angkatan and a study program. */
export async function addStudent(
  db: Database,
  cohortYear: number,
  studyProgramId: number,
) {
  const [student] = await db
    .insert(students)
    .values({
      nim: `uji-${crypto.randomUUID()}`,
      name: "Mahasiswa Uji Poster",
      studyProgramId,
      entryPath: "regular",
      sex: "female",
      cohortYear,
    })
    .returning({ id: students.id });
  if (!student) throw new Error("The student was not added.");
  const account = await addActor(db, ["student"]);
  return { ...account, studentId: student.id };
}

export async function storedPoster(db: Database, id: string) {
  const [poster] = await db
    .select()
    .from(announcementPosters)
    .where(eq(announcementPosters.id, id));
  return poster;
}

/** A poster put straight into the table, past every rule of the app. */
export async function insertPoster(
  db: Database,
  by: string,
  values: Partial<typeof announcementPosters.$inferInsert> = {},
): Promise<string> {
  const [added] = await db
    .insert(announcementPosters)
    .values({
      title: "Poster Uji",
      category: "general",
      startsOn: "2913-10-14",
      endsOn: "2913-10-20",
      addedBy: by,
      addedAt: AT,
      changedBy: by,
      changedAt: AT,
      ...values,
    })
    .returning({ id: announcementPosters.id });
  if (!added) throw new Error("The poster was not added.");
  return added.id;
}
