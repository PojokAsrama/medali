import { isUuid } from "@/db/is-uuid";
import type { Parsed } from "@/parsed";
import { OWN_RECORD } from "./own-record";
import { VIOLATIONS_PER_SAVE_MAX } from "./violation-ids";
import { type PunishmentInput, parsePunishment } from "./violation-input";

/*
 * The ticks of "Usulan otomatis", and their checks once sent. Read by the
 * screen parts in the browser, so nothing here may take from the database
 * code.
 */

/** A mark that was ticked: a resident in one count. Its type is never sent. */
export interface ProposalPick {
  countId: string;
  studentId: string;
}

/** "Jadwalkan" as the form sends it, every field as text. */
export interface SentSchedule {
  /** One for each tick, as `proposalKey` writes it. */
  picks: string[];
  punishment: string;
  otherPunishment: string;
}

export interface ScheduleInput extends PunishmentInput {
  /** Each ticked mark once. */
  picks: ProposalPick[];
}

export const NEEDS_PICKS = "Centang dulu usulan yang akan dijadwalkan.";
export const TOO_MANY_PICKS = `Sekali jadwalkan paling banyak ${VIOLATIONS_PER_SAVE_MAX} usulan.`;
export const PICK_NOT_READ =
  "Centang usulan tidak terbaca. Muat ulang halaman, lalu coba lagi.";

/** A ticked mark as one text, which names it among all others. */
export function proposalKey({ countId, studentId }: ProposalPick): string {
  return `${countId}/${studentId}`;
}

function pickOf(sent: string): ProposalPick | null {
  const [countId = "", studentId = "", ...more] = sent.toLowerCase().split("/");
  const isWhole = isUuid(countId) && isUuid(studentId) && more.length === 0;
  return isWhole ? { countId, studentId } : null;
}

/**
 * Checks "Jadwalkan" as sent: at least one tick and no more than one
 * press takes, each a mark of somebody else, and Jenis hukuman. Whether
 * each is a proposal now is decided where it is scheduled. `ownStudentId`
 * is the student of the account, or null.
 */
export function parseSchedule(
  sent: SentSchedule,
  ownStudentId: string | null,
): Parsed<ScheduleInput> {
  if (sent.picks.length === 0) return { ok: false, error: NEEDS_PICKS };
  if (sent.picks.length > VIOLATIONS_PER_SAVE_MAX) {
    return { ok: false, error: TOO_MANY_PICKS };
  }
  const picks = new Map<string, ProposalPick>();
  for (const each of sent.picks) {
    const pick = pickOf(each);
    if (pick === null) return { ok: false, error: PICK_NOT_READ };
    if (pick.studentId === ownStudentId?.toLowerCase()) return OWN_RECORD;
    picks.set(proposalKey(pick), pick);
  }
  const punishment = parsePunishment(sent.punishment, sent.otherPunishment);
  if (!punishment.ok) return punishment;
  return {
    ok: true,
    value: { picks: [...picks.values()], ...punishment.value },
  };
}

/** The ticks with some keys ticked, or no longer. */
export function withTicks(
  ticked: ReadonlySet<string>,
  keys: string[],
  isTicked: boolean,
): ReadonlySet<string> {
  const next = new Set(ticked);
  for (const key of keys) {
    if (isTicked) next.add(key);
    else next.delete(key);
  }
  return next;
}
