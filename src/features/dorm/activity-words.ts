import { DORM_IDS, DORM_NAMES } from "@/dorms/dorms";
import type { Religion } from "@/religions";
import { shownDay } from "@/ui/day";
import {
  type ActivityCategory,
  type ActivityPattern,
  type Audience,
  type Organiser,
  type OtherHours,
  type RoutinePattern,
  TWO_DORMS,
} from "./activity-ids";

/*
 * How the screens name what a dorm activity holds. Read in the browser
 * too, so nothing here may take from the database code.
 */

export const CATEGORY_WORDS: Record<ActivityCategory, string> = {
  roll_call: "Apel",
  worship: "Ibadah",
  sport: "Olahraga",
  cleaning: "Kebersihan",
  character_building: "Pembinaan karakter",
  study_together: "Belajar bersama",
  arts_and_culture: "Kesenian dan budaya",
  other: "Lainnya",
};

export const PATTERN_WORDS: Record<RoutinePattern, string> = {
  daily: "Harian",
  weekly: "Mingguan",
  monthly: "Bulanan",
};

/** Each religion of "Agama peserta", as the form names it. */
export const RELIGION_WORDS: Record<Religion, string> = {
  islam: "Islam",
  protestant: "Kristen Protestan",
  catholic: "Katolik",
  hindu: "Hindu",
  buddhist: "Buddha",
  confucian: "Konghucu",
};

/** The days of the week, by their number: 0 is Minggu. */
export const WEEKDAY_WORDS = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

/** The short name of a penanggung jawab, as a badge shows it. */
export const ORGANISER_WORDS: Record<Organiser, string> = {
  upk: "UPK",
  coach: "Pelatih",
  bam: "BAM",
};

/** The full name of a penanggung jawab, as the form and Rincian show it. */
export const ORGANISER_NAMES: Record<Organiser, string> = {
  upk: "Unit Pembangunan Karakter",
  coach: "Pelatih",
  bam: "Badan Asrama Mahasiswa",
};

function isDorm(audience: Audience): audience is (typeof DORM_IDS)[number] {
  return DORM_IDS.some((dorm) => dorm === audience);
}

/** Who takes part, as the screens say it. */
export function audienceWords(audience: Audience): string {
  if (isDorm(audience)) return DORM_NAMES[audience];
  if (audience === "men") return "Penghuni putra";
  if (audience === "women") return "Penghuni putri";
  if (audience === TWO_DORMS) return "Asrama Dana Rakca dan Cipta Bakti";
  return "Semua penghuni";
}

/** "Agama peserta" in words: Semua agama, or the religions one by one. */
export function religionsWords(religions: readonly Religion[]): string {
  if (religions.length === 0) return "Semua agama";
  return religions.map((religion) => RELIGION_WORDS[religion]).join(", ");
}

/** "Prodi peserta" in words: Semua prodi, or the study programs by name. */
export function studyProgramsWords(names: readonly string[]): string {
  if (names.length === 0) return "Semua prodi";
  return names.join(", ");
}

/**
 * The residents of which dorms take part in an activity, as the screens
 * say it: those of Dana Rakca and Cipta Bakti when the floor commanders
 * fill its attendance, whatever its Peserta says.
 */
export function dormsWords(activity: {
  audience: Audience;
  byFloorCommanders: boolean;
}): string {
  if (activity.byFloorCommanders) return audienceWords(TWO_DORMS);
  return audienceWords(activity.audience);
}

/**
 * Who takes part in an activity, briefly, as a list says it: the dorms,
 * then its religions and study programs when they are not all, such as
 * "Semua penghuni · D3 Pajak".
 */
export function pesertaWords(activity: {
  audience: Audience;
  religions: readonly Religion[];
  studyProgramNames: readonly string[];
  byFloorCommanders: boolean;
}): string {
  const parts = [dormsWords(activity)];
  if (activity.religions.length > 0) {
    parts.push(religionsWords(activity.religions));
  }
  if (activity.studyProgramNames.length > 0) {
    parts.push(studyProgramsWords(activity.studyProgramNames));
  }
  return parts.join(" · ");
}

/** What a pattern repeats on. */
export interface Repeat {
  pattern: ActivityPattern;
  weekdays: number[];
  monthDay: number | null;
}

/**
 * When an activity repeats, in words: "Setiap hari", "Setiap Rabu, Sabtu"
 * or "Setiap tanggal 1". A one-off activity repeats on nothing.
 */
export function repeatWords(repeat: Repeat): string {
  if (repeat.pattern === "daily") return "Setiap hari";
  if (repeat.pattern === "weekly") {
    const days = repeat.weekdays.map((weekday) => WEEKDAY_WORDS[weekday]);
    return `Setiap ${days.join(", ")}`;
  }
  if (repeat.pattern === "monthly") return `Setiap tanggal ${repeat.monthDay}`;
  return "";
}

/** A place as a list shows it: a line for an activity without one. */
export function placeWords(location: string): string {
  return location === "" ? "-" : location;
}

/** The penanggung jawab in full, with the name of the person or team. */
export function organiserLine(
  organiser: Organiser,
  organiserName: string,
): string {
  const full = ORGANISER_NAMES[organiser];
  return organiserName === "" ? full : `${full} · ${organiserName}`;
}

/**
 * What the message after a save says, as in the prototype: 'Kegiatan
 * "Apel pagi" disimpan (setiap hari) untuk semua penghuni.'
 */
export function savedWords(
  saved: Repeat & { name: string; audience: Audience },
): string {
  const repeat = repeatWords(saved);
  const when = repeat === "" ? "" : ` (${repeat.toLowerCase()})`;
  const who = audienceWords(saved.audience).toLowerCase();
  return `Kegiatan "${saved.name}" disimpan${when} untuk ${who}.`;
}

/** The hours of an activity, such as 05:30–06:15. */
export function hoursWords(startTime: string, endTime: string): string {
  return `${startTime}–${endTime}`;
}

/** The short days of the week, by their number: 0 is Min. */
const SHORT_WEEKDAY_WORDS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

/** Senin first and Minggu last, as a week is read. */
function fromMonday(a: number, b: number): number {
  return ((a + 6) % 7) - ((b + 6) % 7);
}

/** One row of Jam lain, such as "Sab, Min 07:30–08:30". */
function otherHoursWords(row: OtherHours): string {
  const days = [...row.weekdays].sort(fromMonday);
  const names = days.map((weekday) => SHORT_WEEKDAY_WORDS[weekday]);
  return `${names.join(", ")} ${hoursWords(row.startTime, row.endTime)}`;
}

/**
 * Waktu of a repeating activity in Kegiatan rutin: its hours, then each
 * row of Jam lain, such as "05:00–06:00 · Sab, Min 07:30–08:30".
 */
export function routineHoursWords(activity: {
  startTime: string;
  endTime: string;
  otherHours: OtherHours[];
}): string {
  const hours = hoursWords(activity.startTime, activity.endTime);
  return [hours, ...activity.otherHours.map(otherHoursWords)].join(" · ");
}

/** Berlaku: from its first day to its last, or "seterusnya" without one. */
export function validityWords(startsOn: string, endsOn: string | null): string {
  const until = endsOn === null ? "seterusnya" : shownDay(endsOn);
  return `${shownDay(startsOn)} – ${until}`;
}

/** A day with its day of the week, such as Rabu, 14 Okt 2026. */
export function dayWords(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return `${WEEKDAY_WORDS[weekday]}, ${shownDay(day)}`;
}

/**
 * The question before "Hapus beserta riwayat", as in the spec: "Hapus
 * Apel pagi beserta 12 hari presensinya? Tidak dapat dikembalikan."
 */
export function eraseQuestion(name: string, countedDays: number): string {
  return `Hapus ${name} beserta ${countedDays} hari presensinya? Tidak dapat dikembalikan.`;
}

/** What is said once an activity went with its history. */
export function erasedWords(erased: {
  name: string;
  countedDays: number;
}): string {
  return `Kegiatan "${erased.name}" dihapus beserta ${erased.countedDays} hari presensinya.`;
}
