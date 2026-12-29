import { isDay } from "@/db/is-day";
import { isUuid } from "@/db/is-uuid";
import type { Parsed } from "@/parsed";
import { RELIGIONS, type Religion } from "@/religions";
import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_PATTERNS,
  type ActivityCategory,
  type ActivityPattern,
  AUDIENCES,
  type Audience,
  LAST_MONTH_DAY,
  ONE_OFF,
  ORGANISERS,
  type Organiser,
  type OtherHours,
  type RundownLine,
} from "./activity-ids";
import {
  DAYS_OFF_MAX,
  LOCATION_MAX_LENGTH,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  ORGANISER_NAME_MAX_LENGTH,
  RUNDOWN_ACTIVITY_MAX_LENGTH,
  RUNDOWN_MAX_LINES,
  RUNDOWN_TIME_MAX_LENGTH,
} from "./activity-limits";
import {
  HOUR_AND_MINUTE,
  parseOtherHours,
  type SentOtherHours,
} from "./other-hours-input";

/** An activity form as the browser sends it: nothing in it is trusted. */
export interface SentActivity extends SentOtherHours {
  name: string;
  category: string;
  location: string;
  pattern: string;
  weekdays: string[];
  monthDay: string;
  /** Berlaku mulai of a repeating activity. */
  startsOn: string;
  /** Berlaku sampai of a repeating activity; empty for none. */
  endsOn: string;
  /** Tanggal of a one-off activity. */
  day: string;
  startTime: string;
  endTime: string;
  organiser: string;
  organiserName: string;
  audience: string;
  /** "Semua agama", or else the religions ticked in "Agama peserta". */
  allReligions: boolean;
  religions: string[];
  /** "Semua prodi", or else the study programs ticked in "Prodi peserta". */
  allStudyPrograms: boolean;
  studyProgramIds: string[];
  isRequired: boolean;
  /** "Presensi oleh komandan lantai". */
  byFloorCommanders: boolean;
  /** "Boleh Haid" and "Boleh Mandi wajib". */
  allowsMenstruation: boolean;
  allowsGhusl: boolean;
  /** "Pelanggaran bila telat" and "... bila tidak hadir"; empty for "Tidak ada". */
  lateTypeId: string;
  absentTypeId: string;
  daysOff: string[];
  rundownTimes: string[];
  rundownActivities: string[];
}

/** When an activity takes place, as its version keeps it. */
interface Days {
  pattern: ActivityPattern;
  weekdays: number[];
  monthDay: number | null;
  startsOn: string;
  endsOn: string | null;
  daysOff: string[];
}

/** A checked activity, ready to keep. */
export interface ActivityInput extends Days {
  name: string;
  category: ActivityCategory;
  location: string;
  startTime: string;
  endTime: string;
  /** "Jam lain pada hari tertentu"; empty for none. */
  otherHours: OtherHours[];
  organiser: Organiser;
  organiserName: string;
  audience: Audience;
  /** Empty for Semua agama. */
  religions: Religion[];
  /** Empty for Semua prodi. */
  studyProgramIds: number[];
  isRequired: boolean;
  byFloorCommanders: boolean;
  /** Both are off on an activity without "Presensi oleh komandan lantai". */
  allowsMenstruation: boolean;
  allowsGhusl: boolean;
  /** Null for "Tidak ada", and without "Presensi oleh komandan lantai". */
  lateTypeId: string | null;
  absentTypeId: string | null;
  rundown: RundownLine[];
}

const WEEKDAY = /^[0-6]$/;
const MONTH_DAY = /^\d{1,2}$/;
const PROGRAM_ID = /^[1-9]\d{0,8}$/;

function refused(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

function oneOf<T extends string>(
  known: readonly T[],
  sent: string,
): T | undefined {
  return known.find((value) => value === sent);
}

function parseName(sent: string): Parsed<string> {
  const name = sent.trim();
  if (name.length < NAME_MIN_LENGTH) {
    return refused(`Nama kegiatan paling sedikit ${NAME_MIN_LENGTH} huruf.`);
  }
  if (name.length > NAME_MAX_LENGTH) {
    return refused(`Nama kegiatan paling banyak ${NAME_MAX_LENGTH} karakter.`);
  }
  return { ok: true, value: name };
}

function parseText(sent: string, max: number, what: string): Parsed<string> {
  const typed = sent.trim();
  if (typed.length > max)
    return refused(`${what} paling banyak ${max} karakter.`);
  return { ok: true, value: typed };
}

function parseWeekdays(sent: string[]): Parsed<number[]> {
  if (!sent.every((weekday) => WEEKDAY.test(weekday))) {
    return refused("Pilih hari dari daftar.");
  }
  const weekdays = [...new Set(sent.map(Number))].sort((a, b) => a - b);
  if (weekdays.length === 0) {
    return refused("Pilih minimal satu hari untuk pola mingguan.");
  }
  return { ok: true, value: weekdays };
}

function parseMonthDay(sent: string): Parsed<number> {
  const typed = sent.trim();
  const monthDay = Number(typed);
  if (!MONTH_DAY.test(typed) || monthDay < 1 || monthDay > LAST_MONTH_DAY) {
    return refused(`Tanggal setiap bulan harus 1 sampai ${LAST_MONTH_DAY}.`);
  }
  return { ok: true, value: monthDay };
}

/**
 * The days off as sent, each once and in order. The form sends only the
 * days of today and later and those just marked in it, so one form sends
 * at most 100: more is a hand-made request, refused before it is read.
 * How many may still come is for the save to say: it knows which day is
 * today.
 */
function parseDaysOff(sent: string[]): Parsed<string[]> {
  if (sent.length > DAYS_OFF_MAX) {
    return refused(
      `Hari tanpa kegiatan yang dikirim sekaligus paling banyak ${DAYS_OFF_MAX} tanggal.`,
    );
  }
  if (!sent.every(isDay)) {
    return refused(
      "Hari tanpa kegiatan berisi tanggal yang tidak benar. Muat ulang halaman.",
    );
  }
  return { ok: true, value: [...new Set(sent)].sort() };
}

function parseOneOffDays(sent: SentActivity): Parsed<Days> {
  if (!isDay(sent.day)) {
    return refused("Isi tanggal kegiatan dengan tanggal yang benar.");
  }
  return {
    ok: true,
    value: {
      pattern: ONE_OFF,
      weekdays: [],
      monthDay: null,
      startsOn: sent.day,
      endsOn: sent.day,
      daysOff: [],
    },
  };
}

interface Validity {
  startsOn: string;
  endsOn: string | null;
}

function parseValidity(sent: SentActivity): Parsed<Validity> {
  if (!isDay(sent.startsOn)) {
    return refused("Isi Berlaku mulai dengan tanggal yang benar.");
  }
  if (sent.endsOn === "") {
    return { ok: true, value: { startsOn: sent.startsOn, endsOn: null } };
  }
  if (!isDay(sent.endsOn)) {
    return refused(
      "Isi Berlaku sampai dengan tanggal yang benar, atau kosongkan.",
    );
  }
  if (sent.endsOn < sent.startsOn) {
    return refused("Berlaku sampai harus sama atau setelah Berlaku mulai.");
  }
  return { ok: true, value: { startsOn: sent.startsOn, endsOn: sent.endsOn } };
}

interface Repeat {
  weekdays: number[];
  monthDay: number | null;
}

function parseRepeat(
  pattern: ActivityPattern,
  sent: SentActivity,
): Parsed<Repeat> {
  if (pattern === "weekly") {
    const weekdays = parseWeekdays(sent.weekdays);
    if (!weekdays.ok) return weekdays;
    return { ok: true, value: { weekdays: weekdays.value, monthDay: null } };
  }
  if (pattern === "monthly") {
    const monthDay = parseMonthDay(sent.monthDay);
    if (!monthDay.ok) return monthDay;
    return { ok: true, value: { weekdays: [], monthDay: monthDay.value } };
  }
  return { ok: true, value: { weekdays: [], monthDay: null } };
}

function parseRoutineDays(
  pattern: ActivityPattern,
  sent: SentActivity,
): Parsed<Days> {
  const repeat = parseRepeat(pattern, sent);
  if (!repeat.ok) return repeat;
  const validity = parseValidity(sent);
  if (!validity.ok) return validity;
  const daysOff = parseDaysOff(sent.daysOff);
  if (!daysOff.ok) return daysOff;
  return {
    ok: true,
    value: {
      pattern,
      ...repeat.value,
      ...validity.value,
      daysOff: daysOff.value,
    },
  };
}

function parseDays(sent: SentActivity): Parsed<Days> {
  const pattern = oneOf(ACTIVITY_PATTERNS, sent.pattern);
  if (!pattern) return refused("Pilih pola pengulangan.");
  if (pattern === ONE_OFF) return parseOneOffDays(sent);
  return parseRoutineDays(pattern, sent);
}

interface Hours {
  startTime: string;
  endTime: string;
}

function parseHours(sent: Hours): Parsed<Hours> {
  if (!HOUR_AND_MINUTE.test(sent.startTime)) {
    return refused("Isi jam mulai, misalnya 16:00.");
  }
  if (!HOUR_AND_MINUTE.test(sent.endTime)) {
    return refused("Isi jam selesai, misalnya 17:30.");
  }
  if (sent.endTime <= sent.startTime) {
    return refused("Jam selesai harus setelah jam mulai.");
  }
  return { ok: true, value: sent };
}

function parseLine(time: string, activity: string): Parsed<RundownLine> {
  const line = { time: time.trim(), activity: activity.trim() };
  if (line.time.length > RUNDOWN_TIME_MAX_LENGTH) {
    return refused(
      `Jam di rincian kegiatan paling banyak ${RUNDOWN_TIME_MAX_LENGTH} karakter.`,
    );
  }
  if (line.activity.length > RUNDOWN_ACTIVITY_MAX_LENGTH) {
    return refused(
      `Aktivitas di rincian kegiatan paling banyak ${RUNDOWN_ACTIVITY_MAX_LENGTH} karakter.`,
    );
  }
  return { ok: true, value: line };
}

/** The lines of Rincian kegiatan. A line without an activity is left out. */
function parseRundown(
  times: string[],
  activities: string[],
): Parsed<RundownLine[]> {
  if (times.length !== activities.length) {
    return refused("Rincian kegiatan tidak lengkap. Muat ulang halaman.");
  }
  const lines: RundownLine[] = [];
  for (const [place, time = ""] of times.entries()) {
    const line = parseLine(time, activities[place] ?? "");
    if (!line.ok) return line;
    if (line.value.activity !== "") lines.push(line.value);
  }
  if (lines.length > RUNDOWN_MAX_LINES) {
    return refused(
      `Rincian kegiatan paling banyak ${RUNDOWN_MAX_LINES} baris.`,
    );
  }
  return { ok: true, value: lines };
}

/** "Agama peserta": none for Semua agama, else at least one from the list. */
function parseReligions(sent: SentActivity): Parsed<Religion[]> {
  if (sent.allReligions) return { ok: true, value: [] };
  const ticked = new Set<string>(sent.religions);
  const religions = RELIGIONS.filter((religion) => ticked.has(religion));
  if (religions.length !== ticked.size) {
    return refused("Pilih agama peserta dari daftar.");
  }
  if (religions.length === 0) {
    return refused("Pilih minimal satu agama peserta, atau Semua agama.");
  }
  return { ok: true, value: religions };
}

/**
 * "Prodi peserta": none for Semua prodi, else at least one. Whether each
 * study program exists is for the save to say: it reads the database.
 */
function parseStudyPrograms(sent: SentActivity): Parsed<number[]> {
  if (sent.allStudyPrograms) return { ok: true, value: [] };
  if (!sent.studyProgramIds.every((id) => PROGRAM_ID.test(id))) {
    return refused("Pilih prodi peserta dari daftar.");
  }
  const ids = [...new Set(sent.studyProgramIds.map(Number))];
  if (ids.length === 0) {
    return refused("Pilih minimal satu prodi peserta, atau Semua prodi.");
  }
  return { ok: true, value: ids.sort((a, b) => a - b) };
}

interface People {
  organiser: Organiser;
  organiserName: string;
  audience: Audience;
  religions: Religion[];
  studyProgramIds: number[];
}

function parsePeople(sent: SentActivity): Parsed<People> {
  const organiser = oneOf(ORGANISERS, sent.organiser);
  if (!organiser) return refused("Pilih penanggung jawab.");
  const organiserName = parseText(
    sent.organiserName,
    ORGANISER_NAME_MAX_LENGTH,
    "Nama penanggung jawab",
  );
  if (!organiserName.ok) return organiserName;
  const audience = oneOf(AUDIENCES, sent.audience);
  if (!audience) return refused("Pilih peserta.");
  const religions = parseReligions(sent);
  if (!religions.ok) return religions;
  const studyProgramIds = parseStudyPrograms(sent);
  if (!studyProgramIds.ok) return studyProgramIds;
  return {
    ok: true,
    value: {
      organiser,
      organiserName: organiserName.value,
      audience,
      religions: religions.value,
      studyProgramIds: studyProgramIds.value,
    },
  };
}

/** One type of violation as sent, in small letters as the database writes it. */
function parseTypeId(sent: string): Parsed<string | null> {
  if (sent === "") return { ok: true, value: null };
  if (!isUuid(sent)) {
    return refused("Pilih jenis pelanggaran dari daftar, atau Tidak ada.");
  }
  return { ok: true, value: sent.toLowerCase() };
}

/** What only an activity with "Presensi oleh komandan lantai" keeps. */
interface ByCommanders {
  byFloorCommanders: boolean;
  allowsMenstruation: boolean;
  allowsGhusl: boolean;
  lateTypeId: string | null;
  absentTypeId: string | null;
}

const NOT_BY_COMMANDERS: ByCommanders = {
  byFloorCommanders: false,
  allowsMenstruation: false,
  allowsGhusl: false,
  lateTypeId: null,
  absentTypeId: null,
};

/**
 * "Presensi oleh komandan lantai" with the boxes and types under it, none
 * of them without it. Whether a type exists and is on is for the save to
 * say: it reads the database.
 */
function parseByCommanders(sent: SentActivity): Parsed<ByCommanders> {
  if (!sent.byFloorCommanders) return { ok: true, value: NOT_BY_COMMANDERS };
  const lateTypeId = parseTypeId(sent.lateTypeId);
  if (!lateTypeId.ok) return lateTypeId;
  const absentTypeId = parseTypeId(sent.absentTypeId);
  if (!absentTypeId.ok) return absentTypeId;
  return {
    ok: true,
    value: {
      byFloorCommanders: true,
      allowsMenstruation: sent.allowsMenstruation,
      allowsGhusl: sent.allowsGhusl,
      lateTypeId: lateTypeId.value,
      absentTypeId: absentTypeId.value,
    },
  };
}

/**
 * Checks an activity as sent: a name of 3 letters or more, a Kategori
 * and a pattern from the lists, real days in order (a weekly one on at
 * least one day), an end hour after the start hour, a penanggung jawab,
 * Peserta, Agama peserta and Prodi peserta from the lists (at least one
 * of each but for Semua agama and Semua prodi), and nothing longer than
 * its limit. A one-off activity keeps its Tanggal as both its first and
 * last day.
 */
export function parseActivity(sent: SentActivity): Parsed<ActivityInput> {
  const name = parseName(sent.name);
  if (!name.ok) return name;
  const category = oneOf(ACTIVITY_CATEGORIES, sent.category);
  if (!category) return refused("Pilih kategori kegiatan.");
  const location = parseText(sent.location, LOCATION_MAX_LENGTH, "Lokasi");
  if (!location.ok) return location;
  const days = parseDays(sent);
  if (!days.ok) return days;
  const hours = parseHours({
    startTime: sent.startTime,
    endTime: sent.endTime,
  });
  if (!hours.ok) return hours;
  const otherHours = parseOtherHours(sent, days.value);
  if (!otherHours.ok) return otherHours;
  const people = parsePeople(sent);
  if (!people.ok) return people;
  const byCommanders = parseByCommanders(sent);
  if (!byCommanders.ok) return byCommanders;
  const rundown = parseRundown(sent.rundownTimes, sent.rundownActivities);
  if (!rundown.ok) return rundown;

  return {
    ok: true,
    value: {
      name: name.value,
      category,
      location: location.value,
      ...days.value,
      ...hours.value,
      otherHours: otherHours.value,
      ...people.value,
      isRequired: sent.isRequired,
      ...byCommanders.value,
      rundown: rundown.value,
    },
  };
}
