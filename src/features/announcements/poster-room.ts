import { and, asc, desc, eq, gte, lte, ne, sql } from "drizzle-orm";
import { NOT_REMOVED } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { announcementPosters, students, studyPrograms } from "@/db/schema";
import { type FullDay, firstDayTooFull } from "./full-day";
import type { PosterAudience } from "./poster-audience";
import type { PosterDays } from "./poster-days";
import { POSTERS_PER_DAY_MAX } from "./poster-ids";
import { dayIsFull, dayIsFullForSome } from "./poster-input";

/**
 * Makes two saves of posters wait for each other until the transaction
 * ends, so two at once cannot both take the last room of a day.
 */
export async function lockPosters(tx: Database): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext('announcement_posters'))`,
  );
}

/** Every angkatan and study program that has a student, together. */
function readStudentGroups(db: Database) {
  return db
    .selectDistinct({
      cohortYear: students.cohortYear,
      studyProgramId: students.studyProgramId,
      programName: studyPrograms.name,
    })
    .from(students)
    .innerJoin(studyPrograms, eq(studyPrograms.id, students.studyProgramId))
    .where(NOT_REMOVED)
    .orderBy(desc(students.cohortYear), asc(studyPrograms.name));
}

function refusalOf(full: FullDay): { ok: false; error: string } {
  const { day, group, isFullForAll } = full;
  if (isFullForAll) return { ok: false, error: dayIsFull(day) };
  const some = `${group.programName} angkatan ${group.cohortYear}`;
  return { ok: false, error: dayIsFullForSome(day, some) };
}

/**
 * The refusal of a poster that would give a student more than the most
 * posters of a day, or null when there is room. `changedId` is the poster
 * being changed, which does not count against itself, or null for a new
 * one.
 */
export async function fullDayRefusal(
  db: Database,
  asked: PosterDays & PosterAudience,
  changedId: string | null,
): Promise<{ ok: false; error: string } | null> {
  const others = await db
    .select({
      startsOn: announcementPosters.startsOn,
      endsOn: announcementPosters.endsOn,
      cohortYears: announcementPosters.cohortYears,
      studyProgramIds: announcementPosters.studyProgramIds,
    })
    .from(announcementPosters)
    .where(
      and(
        lte(announcementPosters.startsOn, asked.endsOn),
        gte(announcementPosters.endsOn, asked.startsOn),
        changedId === null ? undefined : ne(announcementPosters.id, changedId),
      ),
    );
  if (others.length < POSTERS_PER_DAY_MAX) return null;
  const full = firstDayTooFull(asked, others, await readStudentGroups(db));
  return full === null ? null : refusalOf(full);
}
