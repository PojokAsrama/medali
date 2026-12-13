import { eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormLeaves, dormViolationTypes } from "@/db/schema";
import type { CountMark } from "./count-ids";
import { addTestActivity } from "./test-activities";
import { addTestCount } from "./test-clarifications";
import { addTestActor } from "./test-records";
import {
  addTestType,
  addViolationSetting,
  type ViolationSetting,
} from "./test-violations";

/** Made-up filled floors whose marks are proposed as violations. */

export const LATE: CountMark = { isAbsent: false, note: "", reason: "late" };
export const ABSENT: CountMark = { isAbsent: true, note: "" };
export const PRESENT: CountMark = { isAbsent: false, note: "" };
const GHUSL: CountMark = { isAbsent: false, note: "", reason: "ghusl" };

export interface ProposalSetting {
  /** Ani is Telat and Bea Tidak hadir; Cici is Hadir. */
  ani: string;
  bea: string;
  cici: string;
  /** Dodi of Dana Rakca has Mandi wajib. */
  dodi: string;
  /** Tidak hadir, but lives in no dorm. */
  outsider: string;
  /** Who filled the floors. */
  fillerId: string;
  activityId: string;
  /** Of 1 and of 5 points. */
  lateTypeId: string;
  absentTypeId: string;
  day: string;
  countId: string;
}

type Names = Pick<ViolationSetting, "residents" | "otherDorm" | "outsider">;

/** Every kind of mark, as the settings of the proposals hold them. */
function marksOf({ residents, otherDorm, outsider }: Names) {
  const [ani = "", bea = "", cici = ""] = residents;
  return {
    [ani]: LATE,
    [bea]: ABSENT,
    [cici]: PRESENT,
    [otherDorm]: GHUSL,
    [outsider]: ABSENT,
  };
}

/**
 * A daily Apel from 18:00 to 18:30, filled by floor, with a type for
 * Telat and one for Tidak hadir, whose count of 12 October of the year
 * holds every kind of mark. `year`, `program` and the 5 NIMs are
 * the file's own.
 */
export async function addProposalSetting(
  db: Database,
  year: number,
  program: string,
  nims: [string, string, string, string, string],
): Promise<ProposalSetting> {
  const setting = await addViolationSetting(db, year, program, nims);
  const filler = await addTestActor(db, "Pengisi Presensi Uji", [
    "dorm_manager",
  ]);
  const lateTypeId = await addTestType(db, `Terlambat ${program}`, 1);
  const absentTypeId = await addTestType(db, `Tidak hadir ${program}`, 5);
  const activityId = await addTestActivity(db, filler.id, {
    versions: [
      {
        name: "Apel lantai uji",
        startsOn: `${year}-08-01`,
        startTime: "18:00",
        endTime: "18:30",
        byFloorCommanders: true,
        lateTypeId,
        absentTypeId,
      },
    ],
  });
  const day = `${year}-10-12`;
  const countId = await addTestCount(db, {
    activityId,
    day,
    byId: filler.id,
    marks: marksOf(setting),
  });
  const [ani = "", bea = "", cici = ""] = setting.residents;
  return {
    ani,
    bea,
    cici,
    dodi: setting.otherDorm,
    outsider: setting.outsider,
    fillerId: filler.id,
    activityId,
    lateTypeId,
    absentTypeId,
    day,
    countId,
  };
}

/** A moment on campus. */
export function at(day: string, time: string): Date {
  return new Date(`${day}T${time}:00+07:00`);
}

export async function switchTypeOff(
  db: Database,
  typeId: string,
): Promise<void> {
  await db
    .update(dormViolationTypes)
    .set({ active: false })
    .where(eq(dormViolationTypes.id, typeId));
}

/** An approved Izin pesiar of a resident over the Apel of the setting. */
export async function addTestLeaveOver(
  db: Database,
  setting: ProposalSetting,
  studentId: string,
): Promise<void> {
  await db.insert(dormLeaves).values({
    id: crypto.randomUUID(),
    studentId,
    kind: "outing",
    startsAt: at(setting.day, "09:00"),
    endsAt: at(setting.day, "18:10"),
    purpose: "Membeli buku kuliah",
    destination: "Bintaro",
    contact: "",
    status: "approved",
    sentAt: at(setting.day, "08:00"),
    decidedBy: setting.fillerId,
    decidedAt: at(setting.day, "08:30"),
  });
}
