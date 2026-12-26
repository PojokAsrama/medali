import { count, desc, eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { accounts, dormScheduleUploads } from "@/db/schema";
import { PAGE_SIZE, pageWithin } from "@/ui/list-pages";

/** A saved schedule file, as "Riwayat unggahan jadwal" shows it. */
export interface ShownScheduleUpload {
  id: string;
  fileName: string;
  /** The name of the account that saved it. */
  enteredBy: string;
  enteredAt: Date;
  added: number;
  changed: number;
}

export interface ScheduleUploads {
  rows: ShownScheduleUpload[];
  /** How many files were saved in all. */
  matching: number;
  page: number;
}

/** "Riwayat unggahan jadwal": one page of the saved files, the latest first. */
export async function readScheduleUploads(
  db: Database,
  page: number,
): Promise<ScheduleUploads> {
  const [counted] = await db
    .select({ matching: count() })
    .from(dormScheduleUploads);
  const matching = counted?.matching ?? 0;
  const shown = pageWithin(page, matching);
  const rows = await db
    .select({
      id: dormScheduleUploads.id,
      fileName: dormScheduleUploads.fileName,
      enteredBy: accounts.name,
      enteredAt: dormScheduleUploads.enteredAt,
      added: dormScheduleUploads.added,
      changed: dormScheduleUploads.changed,
    })
    .from(dormScheduleUploads)
    .innerJoin(accounts, eq(accounts.id, dormScheduleUploads.enteredBy))
    .orderBy(desc(dormScheduleUploads.enteredAt), desc(dormScheduleUploads.id))
    .limit(PAGE_SIZE)
    .offset((shown - 1) * PAGE_SIZE);
  return { rows, matching, page: shown };
}
