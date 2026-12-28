import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import { ANNOUNCEMENT_TIME } from "@/features/dorm/violation-ids";
import type { Database } from "./connect";
import { SAMPLE_WARNING_RESIDENTS } from "./sample-dorm-warnings";
import {
  dormViolationChanges,
  dormViolations,
  dormViolationUploads,
} from "./schema";
import { sampleResidents } from "./seed-dorm-counts";
import { sampleAccount } from "./seed-dorm-leaves";
import { keptTypeOf, sampleTypesByName } from "./seed-dorm-violations";

const HOUR_MS = 60 * 60 * 1000;

const MISSED = "Tidak mengikuti apel dan/atau pengecekan";

const REASON = "Advokasi diterima BAM.";

/** How long ago the cleared one was: before the sample SP 1 of its resident, held 10 days ago. */
const CLEARED_DAYS_BACK = 14;

function campusMoment(day: string, time: string): Date {
  return new Date(`${day}T${time}:00+07:00`);
}

/** A made-up violation of a sample file of BAM vercel. */
interface SampleFileViolation {
  bamId: string;
  /** Which of the sample residents it is of, by place in their list. */
  resident: number;
  day: string;
  announcedAt: Date;
  /** When the sample BAM - KI cleared it, or null for one that is not. */
  clearedAt: Date | null;
}

/** Two in Masa advokasi BAM, to try the clearing with, and one cleared yesterday, after an SP had counted it. */
function sampleFileViolations(now: Date): SampleFileViolation[] {
  const today = campusDay(now);
  const hourAgo = new Date(now.getTime() - HOUR_MS);
  const recent = {
    day: campusDay(hourAgo),
    announcedAt: hourAgo,
    clearedAt: null,
  };
  const day = daysAfter(today, -CLEARED_DAYS_BACK);
  return [
    { bamId: "CONTOH-4", resident: 5, ...recent },
    { bamId: "CONTOH-5", resident: 9, ...recent },
    {
      bamId: "CONTOH-6",
      resident: SAMPLE_WARNING_RESIDENTS.firstLetter,
      day,
      announcedAt: campusMoment(day, ANNOUNCEMENT_TIME),
      clearedAt: campusMoment(daysAfter(today, -1), "10:00"),
    },
  ];
}

/**
 * Adds two made-up files of BAM vercel by the sample BAM - KI: one of an
 * hour ago, whose violations are in Masa advokasi BAM, and one of two
 * weeks ago, whose violation was cleared yesterday. Every entry and the
 * clearing have their line in the log.
 */
export async function addSampleDormClearings(
  db: Database,
  now: Date = new Date(),
): Promise<void> {
  const residents = await sampleResidents(db);
  const ki = await sampleAccount(db, "bam_compliance");
  const types = await sampleTypesByName(db, [MISSED]);
  const uploads = new Map<string, typeof dormViolationUploads.$inferInsert>();
  const rows: (typeof dormViolations.$inferInsert)[] = [];
  const lines: (typeof dormViolationChanges.$inferInsert)[] = [];
  for (const { clearedAt, resident, ...made } of sampleFileViolations(now)) {
    const student = residents[resident];
    if (!student) throw new Error("A sample resident is missing.");
    const upload = uploads.get(made.day) ?? {
      id: crypto.randomUUID(),
      fileName: "contoh-pelanggaran-bam.csv",
      fingerprint: String(uploads.size + 1).repeat(64),
      enteredBy: ki,
      enteredAt: made.announcedAt,
    };
    uploads.set(made.day, upload);
    const uploadId = upload.id;
    const id = crypto.randomUUID();
    const line = { violationId: id, changedBy: ki };
    const clearing =
      clearedAt === null
        ? {}
        : { clearedBy: ki, clearedAt, clearingReason: REASON };
    rows.push({
      id,
      batchId: uploadId,
      uploadId,
      studentId: student.id,
      dorm: student.dorm,
      reason: MISSED,
      punishment: "tks",
      ...made,
      ...keptTypeOf(types, { reason: MISSED, isTyped: true }),
      enteredBy: ki,
      enteredAt: made.announcedAt,
      ...clearing,
    });
    lines.push({ ...line, changedAt: made.announcedAt, action: "entered" });
    if (clearedAt === null) continue;
    lines.push({
      ...line,
      changedAt: clearedAt,
      action: "cleared",
      clearingReason: REASON,
    });
  }
  await db.insert(dormViolationUploads).values([...uploads.values()]);
  await db.insert(dormViolations).values(rows);
  await db.insert(dormViolationChanges).values(lines);
}
