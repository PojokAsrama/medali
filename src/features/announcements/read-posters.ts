import { and, count, desc, eq, gte, lte } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { versionOf } from "@/db/row-version";
import { announcementPosters } from "@/db/schema";
import { PAGE_SIZE, pageWithin } from "@/ui/list-pages";
import { meantFor } from "./meant-for";
import type { PosterAudience } from "./poster-audience";
import type { PosterInput } from "./poster-input";

/** A poster as the screens show it. */
export interface Poster extends PosterInput, PosterAudience {
  id: string;
  version: string;
  /** Whether its picture is kept; a sample poster may have none. */
  hasPicture: boolean;
}

export interface PosterPage {
  posters: Poster[];
  page: number;
  matching: number;
}

type PosterRow = typeof announcementPosters.$inferSelect;

function posterOf(row: PosterRow): Poster {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description,
    startsOn: row.startsOn,
    endsOn: row.endsOn,
    cohortYears: row.cohortYears,
    studyProgramIds: row.studyProgramIds,
    version: versionOf(row.changedAt),
    hasPicture: row.pictureKey !== null,
  };
}

/** The newest first: by the first day, then by when each was added. */
const NEWEST_FIRST = [
  desc(announcementPosters.startsOn),
  desc(announcementPosters.addedAt),
  desc(announcementPosters.id),
];

/** One page of every poster, past and to come, for those who manage them. */
export async function readPosterPage(
  db: Database,
  account: AccountForAccess,
  askedPage: number,
): Promise<PosterPage | null> {
  if (!may(account.roles, "manage_announcements")) return null;
  const [total] = await db.select({ total: count() }).from(announcementPosters);
  const matching = total?.total ?? 0;
  const page = pageWithin(askedPage, matching);
  const rows = await db
    .select()
    .from(announcementPosters)
    .orderBy(...NEWEST_FIRST)
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);
  return { posters: rows.map(posterOf), page, matching };
}

/** Whether a poster runs on a day, as the database asks it. */
export function runningOn(today: string) {
  return and(
    lte(announcementPosters.startsOn, today),
    gte(announcementPosters.endsOn, today),
  );
}

/** The posters running today that are for this student. None for any other account. */
export async function readRunningPosters(
  db: Database,
  account: AccountForAccess,
  today: string,
): Promise<Poster[]> {
  if (!may(account.roles, "view_running_announcements")) return [];
  const rows = await db
    .select()
    .from(announcementPosters)
    .where(and(runningOn(today), await meantFor(db, account)))
    .orderBy(...NEWEST_FIRST);
  return rows.map(posterOf);
}

/** Where the picture of a poster is kept, when the account may see it. */
export async function pictureKeyFor(
  db: Database,
  account: AccountForAccess,
  posterId: string,
  today: string,
): Promise<string | null> {
  const managing = may(account.roles, "manage_announcements");
  const [poster] = await db
    .select({ pictureKey: announcementPosters.pictureKey })
    .from(announcementPosters)
    .where(
      and(
        eq(announcementPosters.id, posterId),
        managing
          ? undefined
          : and(runningOn(today), await meantFor(db, account)),
      ),
    );
  return poster?.pictureKey ?? null;
}
