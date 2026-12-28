import { isUuid } from "@/db/is-uuid";
import { MEETINGS_PER_PERIOD } from "@/mentoring/meeting-ids";
import type { Parsed } from "@/parsed";
import {
  type DraftKey,
  parseDraftKey,
  type SentDraftKey,
} from "./draft-change-input";
import { NOT_UNDERSTOOD } from "./refusals";

/** A group to form anew, with its last meeting with the old mentor. */
export interface OldGroupChoice {
  groupId: string;
  /** "Pertemuan terakhir dengan pengasuh lama": 0 for none. */
  lastMeeting: number;
}

export interface OldGroupsInput extends DraftKey {
  choices: OldGroupChoice[];
}

/** One choice as the form sends it: the group, a colon and the meeting. */
export function sentChoice({ groupId, lastMeeting }: OldGroupChoice): string {
  return `${groupId}:${lastMeeting}`;
}

const MEETING = /^\d$/;

/** 0 to the last meeting of a period. */
export const LAST_MEETINGS = Array.from(
  { length: MEETINGS_PER_PERIOD + 1 },
  (_, number) => number,
);

function choiceOf(sent: string): OldGroupChoice | null {
  const [groupId = "", meeting = ""] = sent.split(":");
  if (!isUuid(groupId) || !MEETING.test(meeting)) return null;
  const lastMeeting = Number(meeting);
  return LAST_MEETINGS.includes(lastMeeting) ? { groupId, lastMeeting } : null;
}

export const CHOOSE_A_GROUP = {
  ok: false,
  error: "Centang paling sedikit satu kelompok yang dirombak.",
} as const;

/**
 * Checks "Pilih kelompok yang dirombak" as sent. A group is named once.
 * None at all sets a regrouping that was started aside.
 */
export function parseOldGroups(
  key: SentDraftKey,
  sent: readonly string[],
): Parsed<OldGroupsInput> {
  const parsed = parseDraftKey(key);
  if (!parsed.ok) return parsed;
  if (parsed.value.round === 0) return NOT_UNDERSTOOD;
  const choices: OldGroupChoice[] = [];
  for (const one of sent) {
    const choice = choiceOf(one);
    if (choice === null) return NOT_UNDERSTOOD;
    if (choices.some((other) => other.groupId === choice.groupId))
      return NOT_UNDERSTOOD;
    choices.push(choice);
  }
  const isNew = parsed.value.version === 0;
  if (isNew && choices.length === 0) return CHOOSE_A_GROUP;
  return { ok: true, value: { ...parsed.value, choices } };
}
