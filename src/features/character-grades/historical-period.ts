import { eq } from "drizzle-orm";
import type { AcademicPeriod } from "@/academic-periods/academic-period";
import { hasEnded, lockPeriod } from "@/academic-periods/period-hold";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { semesterClosings } from "@/db/schema";
import type { Parsed } from "@/parsed";

export const NOT_ALLOWED_TO_UPLOAD = {
  ok: false,
  error: "Anda tidak berhak mengunggah nilai historis.",
} as const;
export const NO_PERIOD = {
  ok: false,
  error: "Pilih periode akademik terlebih dahulu.",
} as const;
export const PERIOD_NOT_FOUND = {
  ok: false,
  error:
    "Periode tidak ditemukan. Muat ulang halaman, lalu pilih periode lagi.",
} as const;
export const NOT_ENDED = {
  ok: false,
  error:
    "Periode ini belum berakhir. Nilai historis hanya dapat diunggah untuk periode yang sudah berakhir.",
} as const;
export const ALREADY_CLOSED = {
  ok: false,
  error:
    "Periode ini sudah ditutup, jadi nilainya tidak bisa diunggah lagi. Muat ulang halaman, lalu pilih periode lain.",
} as const;

/** The closing a period already has: who made it and how many grades it keeps. */
export interface PeriodClosing {
  id: string;
  closedBy: string;
  students: number;
}

/** A period a file is sent for, with its closing when it has one. */
export interface UploadPeriod {
  period: AcademicPeriod;
  closing: PeriodClosing | null;
}

async function readPeriodClosing(
  tx: Database,
  periodId: string,
): Promise<PeriodClosing | null> {
  const [closing] = await tx
    .select({
      id: semesterClosings.id,
      closedBy: semesterClosings.closedBy,
      students: semesterClosings.students,
    })
    .from(semesterClosings)
    .where(eq(semesterClosings.periodId, periodId));
  return closing ?? null;
}

/**
 * The period a file is sent for, held until the transaction ends so a
 * closing of it waits, with its closing when it has one. Refused when it
 * is not named, not found, or not closed and not ended on `today`.
 */
export async function heldUploadPeriod(
  tx: Database,
  sentId: string,
  today: string,
): Promise<Parsed<UploadPeriod>> {
  if (sentId === "") return NO_PERIOD;
  if (!isUuid(sentId)) return PERIOD_NOT_FOUND;
  const period = await lockPeriod(tx, sentId);
  if (!period) return PERIOD_NOT_FOUND;
  const closing = await readPeriodClosing(tx, period.id);
  if (closing === null && !hasEnded(period, today)) return NOT_ENDED;
  return { ok: true, value: { period, closing } };
}
