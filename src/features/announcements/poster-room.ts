import { and, gte, lte, ne, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { announcementPosters } from "@/db/schema";
import { firstFullDay, type PosterDays } from "./poster-days";
import { dayIsFull } from "./poster-input";

/**
 * Makes two saves of posters wait for each other until the transaction
 * ends, so two at once cannot both take the last room of a day.
 */
export async function lockPosters(tx: Database): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext('announcement_posters'))`,
  );
}

/**
 * The refusal of days on which the most posters run already, or null when
 * there is room. `changedId` is the poster being changed, whose own days
 * do not count, or null for a new one.
 */
export async function fullDayRefusal(
  db: Database,
  days: PosterDays,
  changedId: string | null,
): Promise<{ ok: false; error: string } | null> {
  const others = await db
    .select({
      startsOn: announcementPosters.startsOn,
      endsOn: announcementPosters.endsOn,
    })
    .from(announcementPosters)
    .where(
      and(
        lte(announcementPosters.startsOn, days.endsOn),
        gte(announcementPosters.endsOn, days.startsOn),
        changedId === null ? undefined : ne(announcementPosters.id, changedId),
      ),
    );
  const day = firstFullDay(days, others);
  return day === null ? null : { ok: false, error: dayIsFull(day) };
}
