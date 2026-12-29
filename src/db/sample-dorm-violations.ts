import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import type { AppealStatus } from "@/features/dorm/appeal-ids";
import {
  ANNOUNCEMENT_TIME,
  type Punishment,
  VIOLATION_REASONS,
} from "@/features/dorm/violation-ids";

/*
 * Made-up dorm violations only, of the made-up residents, and made-up
 * appeals of them.
 */

/** A sample appeal of a violation, sent within its appeal time. */
export interface SampleAppeal {
  status: AppealStatus;
  reason: string;
  /** Catatan BAM; empty for one that waits. */
  note: string;
  /** Whether the drawn sample paper comes with it as its proof. */
  hasProof: boolean;
  sentAt: Date;
}

/** A sample violation, with the moment it is announced. */
export interface SampleViolation {
  /** Which of the sample residents it is of, by place in their list. */
  resident: number;
  day: string;
  /**
   * The name of its type of "Jenis pelanggaran", or the reason as it was
   * typed for an old one that has no type.
   */
  reason: string;
  /** Whether it was recorded with a type, rather than before the list existed. */
  isTyped: boolean;
  punishment: Punishment;
  otherPunishment: string;
  announcedAt: Date;
  /** Whether BAM cancelled it before its announcement. */
  isCancelled: boolean;
  /** Whether BAM - KI removed it as a wrong entry after its announcement. */
  isRemoved: boolean;
  appeal: SampleAppeal | null;
}

/** How many sample residents the violations are spread over. */
export const SAMPLE_VIOLATION_RESIDENTS = 24;

/** How many days before today hold announced sample violations. */
const PAST_DAYS = 10;

const HOUR_MS = 60 * 60 * 1000;

/** Types of the starting list of "Jenis pelanggaran" the sample violations take. */
export const SAMPLE_TYPE_NAMES = [
  "Terlambat apel dan/atau pengecekan",
  "Tidak mengikuti apel dan/atau pengecekan",
  "Tidak menjaga kerapian kamar & isinya",
  "Berada di dalam kamar saat jam produktif",
  "Tidak mengikuti kegiatan pembersihan atau tidak memenuhi kriteria",
];

/**
 * Violations of more days back than this were recorded before "Jenis
 * pelanggaran" existed, with a typed reason, and are "Belum berjenis".
 */
const LAST_TYPED_DAY_BACK = 7;

const PUNISHMENTS: Punishment[] = ["warning", "direct_action", "tks"];

/** How many days `day` is before `today`. */
function daysBetween(day: string, today: string): number {
  const dayMs = 24 * HOUR_MS;
  return Math.round((Date.parse(today) - Date.parse(day)) / dayMs);
}

/** A moment on campus, as a day and an hour such as 21:00. */
function campusMoment(day: string, time: string): Date {
  return new Date(`${day}T${time}:00+07:00`);
}

function violation(
  resident: number,
  day: string,
  announcedAt: Date,
  place: number,
): SampleViolation {
  return {
    resident: resident % SAMPLE_VIOLATION_RESIDENTS,
    day,
    reason: SAMPLE_TYPE_NAMES[place % SAMPLE_TYPE_NAMES.length] ?? "",
    isTyped: true,
    punishment: PUNISHMENTS[place % PUNISHMENTS.length] ?? "warning",
    otherPunishment: "",
    announcedAt,
    isCancelled: false,
    isRemoved: false,
    appeal: null,
  };
}

/**
 * The appeals of the first resident's violations of every third day
 * before today, each sent an hour after its announcement: three days
 * back accepted with its proof, six days back rejected, and nine days
 * back still waiting, as BAM has no deadline.
 */
const PAST_APPEALS: Record<number, Omit<SampleAppeal, "sentAt">> = {
  3: {
    status: "accepted",
    reason:
      "Saya sedang izin resmi pulang ke rumah pada jam tersebut, surat izin terlampir.",
    note: "Izin resmi tercatat pada jam tersebut.",
    hasProof: true,
  },
  6: {
    status: "rejected",
    reason: "Saya sudah hadir tepat waktu, nama saya ada di daftar hadir.",
    note: "Tidak ada nama Anda pada daftar hadir hari itu.",
    hasProof: false,
  },
  9: {
    status: "waiting",
    reason:
      "Saya bertugas sebagai panitia kegiatan kampus sehingga terlambat kembali.",
    note: "",
    hasProof: false,
  },
};

function pastAppeal(back: number, announcedAt: Date): SampleAppeal | null {
  const appeal = PAST_APPEALS[back];
  if (appeal === undefined) return null;
  return { ...appeal, sentAt: new Date(announcedAt.getTime() + HOUR_MS) };
}

/** An old violation, recorded with a typed reason and no type. */
function untyped(made: SampleViolation, place: number): SampleViolation {
  const reason = VIOLATION_REASONS[place % VIOLATION_REASONS.length] ?? "";
  return { ...made, reason, isTyped: false };
}

/**
 * A violation entered for the wrong resident two days before today,
 * removed by BAM - KI after its announcement, for "Riwayat penghapusan".
 */
function removedEntry(today: string): SampleViolation {
  const day = daysAfter(today, -2);
  const removed = violation(15, day, campusMoment(day, ANNOUNCEMENT_TIME), 0);
  removed.isRemoved = true;
  return removed;
}

/**
 * Two violations on each of the days before today, announced at 21:00 of
 * their day, and a third for the first resident on every third day, so
 * that one resident has several, with an appeal in each status. One of
 * them has Hukuman lainnya. Those of more than 7 days back are old ones,
 * "Belum berjenis".
 */
function pastViolations(today: string): SampleViolation[] {
  const past: SampleViolation[] = [];
  for (let back = 1; back <= PAST_DAYS; back++) {
    const day = daysAfter(today, -back);
    const announcedAt = campusMoment(day, ANNOUNCEMENT_TIME);
    past.push(violation(back * 7, day, announcedAt, back));
    past.push(violation(back * 11 + 3, day, announcedAt, back + 1));
    if (back % 3 !== 0) continue;
    const ofFirst = violation(0, day, announcedAt, back + 2);
    ofFirst.appeal = pastAppeal(back, announcedAt);
    past.push(ofFirst);
  }
  for (const [place, made] of past.entries()) {
    const back = daysBetween(made.day, today);
    if (back > LAST_TYPED_DAY_BACK) past[place] = untyped(made, place);
  }
  const [first] = past;
  if (first) {
    first.punishment = "other";
    first.otherPunishment = "Membersihkan musala asrama";
  }
  return [...past, removedEntry(today)];
}

/**
 * Three violations announced an hour ago, in their appeal time: the one
 * of the sixth resident has an appeal with its proof, sent half an hour
 * ago, which waits; the other two are in Masa advokasi.
 */
function appealing(now: Date): SampleViolation[] {
  const announcedAt = new Date(now.getTime() - HOUR_MS);
  const day = campusDay(announcedAt);
  const [first, appealed, last] = [0, 5, 9].map((resident, place) =>
    violation(resident, day, announcedAt, place),
  );
  if (!first || !appealed || !last) return [];
  appealed.appeal = {
    status: "waiting",
    reason:
      "Saya sedang sakit dan beristirahat di klinik asrama pada jam tersebut.",
    note: "",
    hasProof: true,
    sentAt: new Date(now.getTime() - HOUR_MS / 2),
  };
  return [first, appealed, last];
}

/**
 * The next 21:00 on campus at least an hour after now: today's, or
 * tomorrow's once today's is too close or has passed.
 */
export function nextAnnouncement(now: Date): Date {
  const today = campusDay(now);
  const tonight = campusMoment(today, ANNOUNCEMENT_TIME);
  if (tonight.getTime() - now.getTime() >= HOUR_MS) return tonight;
  return campusMoment(daysAfter(today, 1), ANNOUNCEMENT_TIME);
}

/** Two violations of today that wait for their announcement, and one cancelled. */
function waiting(now: Date): SampleViolation[] {
  const announcedAt = nextAnnouncement(now);
  const day = campusDay(now);
  const cancelled = violation(3, day, announcedAt, 2);
  cancelled.isCancelled = true;
  return [
    violation(2, day, announcedAt, 0),
    violation(6, day, announcedAt, 1),
    cancelled,
  ];
}

/**
 * The made-up violations around now: announced ones on the days before
 * today, which went up to Pengelola Asrama, three in their appeal time,
 * and three of today waiting for their announcement, one of them
 * cancelled. Four of the announced ones have an appeal: two waiting, one
 * accepted and one rejected. One announced two days ago was removed as
 * a wrong entry.
 */
export function sampleDormViolations(now: Date): SampleViolation[] {
  return [
    ...pastViolations(campusDay(now)),
    ...appealing(now),
    ...waiting(now),
  ];
}
