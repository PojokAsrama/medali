import { and, asc, count, desc, eq, type SQL } from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { counsellingSharings, students, studyPrograms } from "@/db/schema";
import { sharedLevels } from "@/mental-health/shared-levels";
import { pageWithin } from "@/ui/list-pages";
import { PUBLISHED_PAGE_SIZE, type PublishedList } from "./published-view";

const RIGHT = "share_counselling_data";

/** The sharings published now, of the students the account may see by the right. */
function publishedNow(actor: AccountForAccess): SQL | undefined {
  return and(
    eq(counsellingSharings.status, "published"),
    visibleTo(rowLimitForAction(actor, RIGHT)),
  );
}

/** The date of a published sharing, which the database keeps for every one. */
function publishedDate(publishedAt: Date | null): Date {
  if (publishedAt === null) throw new Error("A published sharing has no date.");
  return publishedAt;
}

/**
 * One page of "Daftar Mahasiswa yang Dipublikasikan" for Konselor: each
 * student whose data is published now, the latest published first, then
 * by name. A sharing withdrawn or ended is left out. Only what the list
 * shows is read: never the summary; the level only where it is shared.
 * Null, with nothing read, for an account without the right.
 */
export async function readPublishedList(
  db: Database,
  actor: AccountForAccess,
  asked: number,
): Promise<PublishedList | null> {
  if (!may(actor.roles, RIGHT)) return null;
  const where = publishedNow(actor);
  const [found] = await db
    .select({ matching: count() })
    .from(counsellingSharings)
    .innerJoin(students, eq(students.id, counsellingSharings.studentId))
    .where(where);
  const matching = found?.matching ?? 0;
  const page = pageWithin(asked, matching, PUBLISHED_PAGE_SIZE);
  const { latest, joined } = sharedLevels(db);
  const rows = await db
    .select({
      studentId: students.id,
      name: students.name,
      nim: students.nim,
      program: studyPrograms.name,
      recipients: counsellingSharings.recipients,
      data: counsellingSharings.data,
      level: latest.level,
      publishedAt: counsellingSharings.publishedAt,
    })
    .from(counsellingSharings)
    .innerJoin(students, eq(students.id, counsellingSharings.studentId))
    .innerJoin(studyPrograms, eq(studyPrograms.id, students.studyProgramId))
    .leftJoin(latest, joined)
    .where(where)
    .orderBy(
      desc(counsellingSharings.publishedAt),
      asc(students.name),
      asc(students.nim),
    )
    .limit(PUBLISHED_PAGE_SIZE)
    .offset((page - 1) * PUBLISHED_PAGE_SIZE);
  return {
    rows: rows.map((row) => ({
      ...row,
      publishedAt: publishedDate(row.publishedAt),
    })),
    matching,
    page,
  };
}
