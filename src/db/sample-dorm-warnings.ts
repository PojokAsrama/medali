import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import {
  ANNOUNCEMENT_TIME,
  APPEAL_HOURS,
  type Punishment,
} from "@/features/dorm/violation-ids";
import {
  DEFAULT_CALL_PLACE,
  DEFAULT_CALL_TIME,
  SP_POINTS,
  type WarningLevel,
} from "@/features/dorm/warning-ids";
import { SAMPLE_VIOLATION_RESIDENTS } from "./sample-dorm-violations";

/*
 * Made-up calls and warning letters only, of made-up residents, with the
 * made-up violations that led to them.
 */

/** Which of the sample residents, by place in their list, has what. */
export const SAMPLE_WARNING_RESIDENTS = {
  /** Called for SP 1, the call scheduled for tomorrow. */
  called: SAMPLE_VIOLATION_RESIDENTS,
  /** Given SP 1, with one violation more since. */
  firstLetter: SAMPLE_VIOLATION_RESIDENTS + 1,
  /** Given all three SPs, with the proposal to Kepala Unit, Diajukan. */
  thirdLetter: SAMPLE_VIOLATION_RESIDENTS + 2,
  /** Given all three SPs, with the proposal Diproses by Kepala Unit. */
  handledLetter: SAMPLE_VIOLATION_RESIDENTS + 3,
  /** Given SP 1 and SP 2, and called for SP 3, not scheduled yet. */
  secondLetter: SAMPLE_VIOLATION_RESIDENTS + 4,
} as const;

/**
 * The types of the starting list the sample violations behind the calls
 * take turns at, each of 10 points.
 */
export const SAMPLE_WARNING_TYPE_NAMES = [
  "Berada di dalam kamar saat jam produktif",
  "Membawa makanan atau paket dari luar tanpa izin UPK (GoFood, jastip, dll)",
];

/** The points each of those types has in the starting list. */
export const SAMPLE_WARNING_POINTS = 10;

/** How many of them reach SP 1, SP 2 and SP 3 in all: 4, 5 and 7. */
const TO_FIRST = Math.ceil(SP_POINTS[1] / SAMPLE_WARNING_POINTS);
const TO_SECOND = Math.ceil(SP_POINTS[2] / SAMPLE_WARNING_POINTS);
const TO_THIRD = Math.ceil(SP_POINTS[3] / SAMPLE_WARNING_POINTS);

/** A reduction by Pengelola Asrama of a sample violation. */
export interface SampleReduction {
  at: Date;
  reason: string;
}

/** A sample violation that went up to Pengelola Asrama long ago. */
export interface SampleCountedViolation {
  resident: number;
  day: string;
  /** The name of its type, one of `SAMPLE_WARNING_TYPE_NAMES`. */
  reason: string;
  punishment: Punishment;
  announcedAt: Date;
  /** Its reduction, or null for one that still counts. */
  reduction: SampleReduction | null;
}

export interface SampleCall {
  day: string;
  time: string;
  place: string;
  /** When Pengelola Asrama sent it. */
  sentAt: Date;
}

export interface SampleIssue {
  at: Date;
  result: string;
  proposalNote: string;
}

/** Kepala Unit marking the proposal of a sample SP 3 Diproses. */
export interface SampleHandling {
  at: Date;
  note: string;
}

/** A sample call and the SP that followed it, or none yet. */
export interface SampleLetter {
  resident: number;
  level: WarningLevel;
  call: SampleCall;
  issue: SampleIssue | null;
  /** The handling of the proposal of an SP 3, or null while it is Diajukan. */
  handling: SampleHandling | null;
}

export interface SampleWarnings {
  violations: SampleCountedViolation[];
  letters: SampleLetter[];
}

const PUNISHMENTS: Punishment[] = ["warning", "direct_action", "tks"];

/** An hour after the appeal time of an announcement ends. */
const REDUCED_AFTER_MS = (APPEAL_HOURS + 1) * 60 * 60 * 1000;

/** A moment on campus, as a day and an hour such as 16:00. */
function campusMoment(day: string, time: string): Date {
  return new Date(`${day}T${time}:00+07:00`);
}

/**
 * The day so many days before today, but never before the running
 * period began, so that the violation counts in it.
 */
function dayBack(today: string, back: number, periodStart: string): string {
  const day = daysAfter(today, -back);
  return day < periodStart ? periodStart : day;
}

/** One violation a day, from `firstBack` days before today onwards. */
function violationsOf(
  resident: number,
  amount: number,
  firstBack: number,
  today: string,
  periodStart: string,
): SampleCountedViolation[] {
  const made: SampleCountedViolation[] = [];
  for (let place = 0; place < amount; place++) {
    const day = dayBack(today, firstBack - place, periodStart);
    made.push({
      resident,
      day,
      reason:
        SAMPLE_WARNING_TYPE_NAMES[place % SAMPLE_WARNING_TYPE_NAMES.length] ??
        "",
      punishment: PUNISHMENTS[place % PUNISHMENTS.length] ?? "warning",
      announcedAt: campusMoment(day, ANNOUNCEMENT_TIME),
      reduction: null,
    });
  }
  return made;
}

/**
 * The violations of a resident that reach all three SPs, those of each
 * SP from their own number of days before today onwards.
 */
function violationsToThird(
  resident: number,
  [first, second, third]: [number, number, number],
  today: string,
  periodStart: string,
): SampleCountedViolation[] {
  return [
    ...violationsOf(resident, TO_FIRST, first, today, periodStart),
    ...violationsOf(resident, TO_SECOND - TO_FIRST, second, today, periodStart),
    ...violationsOf(resident, TO_THIRD - TO_SECOND, third, today, periodStart),
  ];
}

/** A call held so many days before today, and the SP issued after it. */
function heldCall(
  resident: number,
  level: WarningLevel,
  back: number,
  today: string,
  issue: Omit<SampleIssue, "at">,
): SampleLetter {
  const day = daysAfter(today, -back);
  return {
    resident,
    level,
    call: {
      day,
      time: DEFAULT_CALL_TIME,
      place: DEFAULT_CALL_PLACE,
      sentAt: campusMoment(daysAfter(day, -2), "10:00"),
    },
    issue: { ...issue, at: campusMoment(day, "16:30") },
    handling: null,
  };
}

/** A held call whose SP 3 proposal Kepala Unit handled at 10:00 so many days before today. */
function handledCall(
  letter: SampleLetter,
  back: number,
  today: string,
  note: string,
): SampleLetter {
  const at = campusMoment(daysAfter(today, -back), "10:00");
  return { ...letter, handling: { at, note } };
}

/**
 * The violations with the latest of a resident reduced at 10:00 so many
 * days before today, or, early in the period where its violations share
 * a day, an hour after its appeal time ended.
 */
function reduceLatest(
  violations: SampleCountedViolation[],
  resident: number,
  back: number,
  today: string,
  reason: string,
): SampleCountedViolation[] {
  const latest = violations.findLast((each) => each.resident === resident);
  if (!latest) return violations;
  const planned = campusMoment(daysAfter(today, -back), "10:00").getTime();
  const earliest = latest.announcedAt.getTime() + REDUCED_AFTER_MS;
  const at = new Date(Math.max(planned, earliest));
  return violations.map((each) =>
    each === latest ? { ...each, reduction: { at, reason } } : each,
  );
}

/**
 * Five residents past the ones the other sample violations are spread
 * over, each violation of 10 points: one with 4 counted violations, 40
 * points, called for SP 1 tomorrow at 16:00; one with 5, given SP 1 ten
 * days ago; two with 7, 70 points, given all three SPs, one with its
 * proposal to Kepala Unit still Diajukan and one with it Diproses five
 * days ago; and one with 7, given SP 1 and SP 2 and called for SP 3, its
 * call not scheduled yet. Their violations fall on the days of the
 * running period before that. The latest violation of the second was
 * reduced five days ago, and the latest of the third yesterday, each
 * after an accepted clarification: their SPs stay.
 */
export function sampleDormWarnings(
  now: Date,
  periodStart: string,
): SampleWarnings {
  const today = campusDay(now);
  const { called, firstLetter, secondLetter, thirdLetter, handledLetter } =
    SAMPLE_WARNING_RESIDENTS;
  const counted = [
    ...violationsToThird(handledLetter, [26, 16, 11], today, periodStart),
    ...violationsOf(called, TO_FIRST, 18, today, periodStart),
    ...violationsOf(firstLetter, TO_FIRST + 1, 20, today, periodStart),
    ...violationsToThird(thirdLetter, [22, 12, 6], today, periodStart),
    ...violationsToThird(secondLetter, [21, 11, 4], today, periodStart),
  ];
  const firstReduced = reduceLatest(
    counted,
    firstLetter,
    5,
    today,
    "Klarifikasi diterima: mahasiswa terbukti sedang izin resmi pada jam itu.",
  );
  const violations = reduceLatest(
    firstReduced,
    thirdLetter,
    1,
    today,
    "Klarifikasi diterima: mahasiswa sedang bertugas di kegiatan kampus.",
  );
  const tomorrow = daysAfter(today, 1);
  const letters: SampleLetter[] = [
    {
      resident: called,
      level: 1,
      call: {
        day: tomorrow,
        time: DEFAULT_CALL_TIME,
        place: DEFAULT_CALL_PLACE,
        sentAt: new Date(now.getTime() - 60 * 60 * 1000),
      },
      issue: null,
      handling: null,
    },
    heldCall(firstLetter, 1, 10, today, {
      result:
        "Mahasiswa mengakui pelanggaran dan berkomitmen memperbaiki kedisiplinan.",
      proposalNote: "",
    }),
    heldCall(thirdLetter, 1, 14, today, {
      result:
        "Mahasiswa hadir, mengakui keterlambatan berulang, dan berjanji tepat waktu.",
      proposalNote: "",
    }),
    heldCall(thirdLetter, 2, 8, today, {
      result:
        "Mahasiswa hadir dan mengakui pelanggaran berulang setelah menerima SP 1.",
      proposalNote: "",
    }),
    heldCall(thirdLetter, 3, 3, today, {
      result:
        "Mahasiswa hadir dan mengakui pelanggaran berulang setelah menerima SP 2.",
      proposalNote:
        "Pelanggaran tetap berulang setelah SP 2; diusulkan hukuman disiplin ringan.",
    }),
    heldCall(handledLetter, 1, 18, today, {
      result:
        "Mahasiswa hadir, mengakui sering tidak mengikuti apel malam, dan berjanji memperbaiki.",
      proposalNote: "",
    }),
    heldCall(handledLetter, 2, 13, today, {
      result:
        "Mahasiswa hadir dan mengakui masih tidak mengikuti apel malam setelah SP 1.",
      proposalNote: "",
    }),
    handledCall(
      heldCall(handledLetter, 3, 7, today, {
        result:
          "Mahasiswa hadir dan mengakui masih tidak mengikuti apel malam setelah SP 2.",
        proposalNote:
          "Pelanggaran apel malam berulang setelah SP 2; mohon diproses hukuman disiplin.",
      }),
      5,
      today,
      "Diteruskan ke Pembina Disiplin Mahasiswa untuk pemeriksaan dan penetapan hukuman ringan.",
    ),
    heldCall(secondLetter, 1, 13, today, {
      result: "Mahasiswa hadir dan berjanji mematuhi tata tertib asrama.",
      proposalNote: "",
    }),
    heldCall(secondLetter, 2, 7, today, {
      result: "Mahasiswa hadir dan mengakui pelanggarannya setelah SP 1.",
      proposalNote: "",
    }),
  ];
  return { violations, letters };
}
