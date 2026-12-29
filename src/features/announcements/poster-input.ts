import { isDay } from "@/db/is-day";
import type { Parsed } from "@/parsed";
import { shownDay } from "@/ui/day";
import type { PosterAudience } from "./poster-audience";
import type { PosterDays } from "./poster-days";
import {
  DESCRIPTION_MAX_LENGTH,
  POSTER_CATEGORIES,
  POSTERS_PER_DAY_MAX,
  type PosterCategory,
  TITLE_MAX_LENGTH,
} from "./poster-ids";

/*
 * What a manager fills in for a poster, checked in the browser to answer
 * at once, and again on the server. Nothing here may take from the
 * database code but the plain check of a day.
 */

/** The fields as the form sends them: nothing in them is trusted. */
export interface PosterFields {
  title: string;
  category: string;
  description: string;
  startsOn: string;
  endsOn: string;
  /** "all", or "some" for the angkatan and study programs ticked. */
  audience: string;
  cohortYears: string[];
  studyProgramIds: string[];
}

export interface PosterInput extends PosterDays, PosterAudience {
  title: string;
  category: PosterCategory;
  /** Null when the manager wrote none. */
  description: string | null;
}

export const NO_TITLE = "Isi judul poster.";
export const TITLE_TOO_LONG = `Judul maksimal ${TITLE_MAX_LENGTH} karakter.`;
export const NO_CATEGORY = "Pilih kategori.";
export const DESCRIPTION_TOO_LONG = `Keterangan maksimal ${DESCRIPTION_MAX_LENGTH.toLocaleString("id-ID")} karakter.`;
export const NO_DAYS = "Isi tanggal mulai dan tanggal selesai.";
export const ENDS_BEFORE_START =
  "Tanggal selesai tidak boleh sebelum tanggal mulai.";
export const ALREADY_OVER =
  "Tanggal selesai sudah lewat, sehingga poster tidak akan tayang. Pilih tanggal selesai hari ini atau sesudahnya.";

export const NO_AUDIENCE =
  "Centang minimal satu angkatan atau prodi, atau pilih Semua mahasiswa.";
export const UNKNOWN_AUDIENCE =
  "Sasaran yang dipilih tidak dikenali. Muat ulang halaman, lalu pilih lagi.";

/** Said when every student the poster is for has the most posters on a day. */
export function dayIsFull(day: string): string {
  return `Semua mahasiswa sasaran poster ini sudah mendapat ${POSTERS_PER_DAY_MAX} poster pada ${shownDay(day)}. Ubah tanggal poster ini, atau hapus poster lain lebih dulu.`;
}

/**
 * Said when only some of them have. `some` names an example, such as
 * "D3 Pajak angkatan 2025".
 */
export function dayIsFullForSome(day: string, some: string): string {
  return `Sebagian mahasiswa sasaran, misalnya ${some}, sudah mendapat ${POSTERS_PER_DAY_MAX} poster pada ${shownDay(day)}. Ubah tanggal atau sasaran poster ini, atau hapus poster lain lebih dulu.`;
}

function refusal(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

/** Characters a text may not hold: the database refuses the first. */
function cleaned(text: string): string {
  return text.replaceAll("\u0000", "").replaceAll("\r\n", "\n").trim();
}

function categoryOf(sent: string): PosterCategory | null {
  return POSTER_CATEGORIES.find((category) => category === sent) ?? null;
}

const YEAR = /^[1-9]\d{3}$/;
const PROGRAM_ID = /^[1-9]\d{0,8}$/;

/** The ticked numbers, each once and in order. */
function numbersOf(sent: string[]): number[] {
  return [...new Set(sent.map(Number))].sort((one, other) => one - other);
}

/**
 * "Sasaran". Whether each study program exists is for the save to say: it
 * reads the database.
 */
function parseAudience(sent: PosterFields): Parsed<PosterAudience> {
  if (sent.audience === "all") {
    return { ok: true, value: { cohortYears: [], studyProgramIds: [] } };
  }
  const isKnown =
    sent.audience === "some" &&
    sent.cohortYears.every((year) => YEAR.test(year)) &&
    sent.studyProgramIds.every((id) => PROGRAM_ID.test(id));
  if (!isKnown) return refusal(UNKNOWN_AUDIENCE);
  const cohortYears = numbersOf(sent.cohortYears);
  const studyProgramIds = numbersOf(sent.studyProgramIds);
  if (cohortYears.length + studyProgramIds.length === 0) {
    return refusal(NO_AUDIENCE);
  }
  return { ok: true, value: { cohortYears, studyProgramIds } };
}

export function parsePoster(sent: PosterFields): Parsed<PosterInput> {
  const title = cleaned(sent.title).replace(/\s+/g, " ");
  if (title === "") return refusal(NO_TITLE);
  if (title.length > TITLE_MAX_LENGTH) return refusal(TITLE_TOO_LONG);
  const category = categoryOf(sent.category);
  if (category === null) return refusal(NO_CATEGORY);
  const description = cleaned(sent.description);
  if (description.length > DESCRIPTION_MAX_LENGTH) {
    return refusal(DESCRIPTION_TOO_LONG);
  }
  const { startsOn, endsOn } = sent;
  if (!isDay(startsOn) || !isDay(endsOn)) return refusal(NO_DAYS);
  if (endsOn < startsOn) return refusal(ENDS_BEFORE_START);
  const audience = parseAudience(sent);
  if (!audience.ok) return audience;
  return {
    ok: true,
    value: {
      title,
      category,
      description: description === "" ? null : description,
      startsOn,
      endsOn,
      ...audience.value,
    },
  };
}

/** The same for a new poster, which must still have a day to run on. */
export function parseNewPoster(
  sent: PosterFields,
  today: string,
): Parsed<PosterInput> {
  const parsed = parsePoster(sent);
  if (parsed.ok && parsed.value.endsOn < today) return refusal(ALREADY_OVER);
  return parsed;
}
