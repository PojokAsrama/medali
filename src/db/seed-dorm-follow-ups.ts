import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import { weekdayOf } from "@/academic-periods/weekdays";
import type { HeldPunishment } from "@/features/dorm/follow-up-ids";
import { ANNOUNCEMENT_TIME } from "@/features/dorm/violation-ids";
import type { Database } from "./connect";
import {
  dormFollowUpMarks,
  dormViolationChanges,
  dormViolations,
  dormViolationUploads,
} from "./schema";
import { sampleResidents } from "./seed-dorm-counts";
import { sampleAccount } from "./seed-dorm-leaves";
import { keptTypeOf, sampleTypesByName } from "./seed-dorm-violations";

/** A made-up violation of the sample file of BAM vercel. */
interface SampleFileViolation {
  bamId: string;
  /** Which of the sample residents it is of, by place in their list. */
  resident: number;
  reason: string;
  punishment: HeldPunishment;
  /** What the weekly file said of its follow-up; null when no file named it yet. */
  mark: "open" | "closed" | null;
}

const LATE = "Terlambat apel dan/atau pengecekan";
const MISSED = "Tidak mengikuti apel dan/atau pengecekan";

/** One whose Binsik is still open, one whose TKS was done later, and one to try a weekly file with. */
const SAMPLE_FILE_VIOLATIONS: SampleFileViolation[] = [
  {
    bamId: "CONTOH-1",
    resident: 0,
    reason: LATE,
    punishment: "direct_action",
    mark: "open",
  },
  {
    bamId: "CONTOH-2",
    resident: 5,
    reason: MISSED,
    punishment: "tks",
    mark: "closed",
  },
  {
    bamId: "CONTOH-3",
    resident: 9,
    reason: MISSED,
    punishment: "tks",
    mark: null,
  },
];

function campusMoment(day: string, time: string): Date {
  return new Date(`${day}T${time}:00+07:00`);
}

/** The latest Minggu before today, when the sample Binsik was held. */
function lastSunday(today: string): string {
  return daysAfter(today, -(weekdayOf(today) || 7));
}

/**
 * Adds one made-up file of BAM vercel of the week before, with three
 * violations of the sample residents, and the marks of a weekly file on
 * two of them: one open, and one the sample Pengelola Asrama closed the
 * day after. The sample BAM - KI uploads both files. Every entry, mark
 * and closing has its line in the log.
 */
export async function addSampleDormFollowUps(
  db: Database,
  now: Date = new Date(),
): Promise<void> {
  const residents = await sampleResidents(db);
  const ki = await sampleAccount(db, "bam_compliance");
  const manager = await sampleAccount(db, "dorm_manager");
  const types = await sampleTypesByName(db, [LATE, MISSED]);
  const sunday = lastSunday(campusDay(now));
  const heldDays = { direct_action: sunday, tks: daysAfter(sunday, -1) };
  const day = daysAfter(sunday, -4);
  const enteredAt = campusMoment(day, "20:00");
  const uploadId = crypto.randomUUID();
  const rows: (typeof dormViolations.$inferInsert)[] = [];
  const marks: (typeof dormFollowUpMarks.$inferInsert)[] = [];
  const lines: (typeof dormViolationChanges.$inferInsert)[] = [];
  for (const { bamId, resident, mark, ...made } of SAMPLE_FILE_VIOLATIONS) {
    const student = residents[resident];
    if (!student) throw new Error("A sample resident is missing.");
    const violationId = crypto.randomUUID();
    rows.push({
      id: violationId,
      batchId: uploadId,
      uploadId,
      bamId,
      studentId: student.id,
      dorm: student.dorm,
      day,
      ...made,
      ...keptTypeOf(types, { reason: made.reason, isTyped: true }),
      announcedAt: campusMoment(day, ANNOUNCEMENT_TIME),
      enteredBy: ki,
      enteredAt,
    });
    lines.push({
      violationId,
      changedBy: ki,
      changedAt: enteredAt,
      action: "entered",
    });
    if (mark === null) continue;
    const heldDay = heldDays[made.punishment];
    const markedAt = campusMoment(heldDay, "20:00");
    const closedAt = campusMoment(daysAfter(heldDay, 1), "10:00");
    const closing = mark === "closed" ? { closedBy: manager, closedAt } : {};
    marks.push({
      violationId,
      heldDay,
      enteredBy: ki,
      enteredAt: markedAt,
      ...closing,
    });
    lines.push({
      violationId,
      changedBy: ki,
      changedAt: markedAt,
      action: "follow_up_missed",
    });
    if (mark === "open") continue;
    lines.push({
      violationId,
      changedBy: manager,
      changedAt: closedAt,
      action: "follow_up_done",
    });
  }
  await db.insert(dormViolationUploads).values({
    id: uploadId,
    fileName: "contoh-pelanggaran-bam.csv",
    fingerprint: "0".repeat(64),
    enteredBy: ki,
    enteredAt,
  });
  await db.insert(dormViolations).values(rows);
  await db.insert(dormFollowUpMarks).values(marks);
  await db.insert(dormViolationChanges).values(lines);
}
