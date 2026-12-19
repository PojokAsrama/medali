import { isDay } from "@/db/is-day";
import type { Parsed } from "@/parsed";
import { shownDay } from "@/ui/day";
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
}

export interface PosterInput extends PosterDays {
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

/** Said when the most posters run already on one of the days asked for. */
export function dayIsFull(day: string): string {
  return `Sudah ada ${POSTERS_PER_DAY_MAX} poster yang tayang pada ${shownDay(day)}. Ubah tanggal poster ini, atau hapus poster lain lebih dulu.`;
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
  return {
    ok: true,
    value: {
      title,
      category,
      description: description === "" ? null : description,
      startsOn,
      endsOn,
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
