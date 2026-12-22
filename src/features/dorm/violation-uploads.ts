import { and, count, desc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "@/db/connect";
import { accounts, dormViolations, dormViolationUploads } from "@/db/schema";
import { pageWithin } from "@/ui/list-pages";
import { isUploadCancellable } from "./upload-cancel-rules";
import { VIOLATIONS_PAGE_SIZE } from "./violation-ids";

/** An upload of a violation file, as "Riwayat unggahan" shows it. */
export interface ShownUpload {
  id: string;
  fileName: string;
  /** The name of the account that saved it. */
  enteredBy: string;
  enteredAt: Date;
  /** How many violations it saved. */
  rows: number;
  /** How many of them are neither removed nor cancelled. */
  inForce: number;
  cancelledAt: Date | null;
  /** The name of the account that cancelled it, or null. */
  cancelledBy: string | null;
  /** Alasan of "Batalkan"; empty unless it is cancelled. */
  cancelReason: string;
  /** Whether "Batalkan" is offered now. */
  cancellable: boolean;
}

export interface UploadHistory {
  rows: ShownUpload[];
  /** How many uploads there are. */
  matching: number;
  page: number;
}

const canceller = alias(accounts, "canceller");

const ROWS =
  sql<number>`(select count(*) from ${dormViolations} where ${dormViolations.uploadId} = ${dormViolationUploads.id})`.mapWith(
    Number,
  );

const IN_FORCE =
  sql<number>`(select count(*) from ${dormViolations} where ${and(
    eq(dormViolations.uploadId, dormViolationUploads.id),
    isNull(dormViolations.removedAt),
    isNull(dormViolations.cancelledAt),
  )})`.mapWith(Number);

/**
 * "Riwayat unggahan": every upload of a violation file, the latest saved
 * first, 20 a page, with whether "Batalkan" is offered at `now`, by the
 * server's clock.
 */
export async function readViolationUploads(
  db: Database,
  page: number,
  now: Date,
): Promise<UploadHistory> {
  const [counted] = await db
    .select({ matching: count() })
    .from(dormViolationUploads);
  const matching = counted?.matching ?? 0;
  const shown = pageWithin(page, matching, VIOLATIONS_PAGE_SIZE);
  const rows = await db
    .select({
      id: dormViolationUploads.id,
      fileName: dormViolationUploads.fileName,
      enteredBy: accounts.name,
      enteredAt: dormViolationUploads.enteredAt,
      rows: ROWS,
      inForce: IN_FORCE,
      cancelledAt: dormViolationUploads.cancelledAt,
      cancelledBy: canceller.name,
      cancelReason: dormViolationUploads.cancelReason,
    })
    .from(dormViolationUploads)
    .innerJoin(accounts, eq(accounts.id, dormViolationUploads.enteredBy))
    .leftJoin(canceller, eq(canceller.id, dormViolationUploads.cancelledBy))
    .orderBy(
      desc(dormViolationUploads.enteredAt),
      desc(dormViolationUploads.id),
    )
    .limit(VIOLATIONS_PAGE_SIZE)
    .offset((shown - 1) * VIOLATIONS_PAGE_SIZE);
  return {
    rows: rows.map((row) => ({
      ...row,
      cancellable: isUploadCancellable(row, now),
    })),
    matching,
    page: shown,
  };
}
