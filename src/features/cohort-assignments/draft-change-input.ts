import { isUuid } from "@/db/is-uuid";
import type { entryPath } from "@/db/schema";
import type { Parsed } from "@/parsed";
import type { AssignmentKey } from "./assignment-key";
import { stageOf, versionOf } from "./forming-input";
import { NO_RUNNING_PERIOD, NOT_UNDERSTOOD } from "./refusals";

/** Which draft a change is for, as the form sends it. */
export interface SentDraftKey {
  stage: string;
  version: string;
  /**
   * The running academic period, read by the server and never sent by
   * the form. Empty while no period runs.
   */
  periodId: string;
}

/** The draft a change is for, and the version it was shown with. */
export interface DraftKey extends AssignmentKey {
  version: number;
}

/** What the tab knows of the draft it shows, and sends with a change. */
export type ShownKey = Omit<DraftKey, "periodId">;

export function parseDraftKey(sent: SentDraftKey): Parsed<DraftKey> {
  if (sent.periodId === "") return NO_RUNNING_PERIOD;
  const stage = stageOf(sent.stage);
  const version = versionOf(sent.version);
  if (stage === null || version === null || !isUuid(sent.periodId)) {
    return NOT_UNDERSTOOD;
  }
  return { ok: true, value: { stage, periodId: sent.periodId, version } };
}

export interface SentMentorChoice extends SentDraftKey {
  groupId: string;
  /** Empty for "Pilih pengasuh…", which takes the mentor off the group. */
  mentorId: string;
}

export interface MentorChoiceInput extends DraftKey {
  groupId: string;
  /** Null to leave the group without a mentor. */
  mentorId: string | null;
}

export function parseMentorChoice(
  sent: SentMentorChoice,
): Parsed<MentorChoiceInput> {
  const key = parseDraftKey(sent);
  if (!key.ok) return key;
  const { groupId, mentorId } = sent;
  if (!isUuid(groupId)) return NOT_UNDERSTOOD;
  if (mentorId === "")
    return { ok: true, value: { ...key.value, groupId, mentorId: null } };
  if (!isUuid(mentorId)) return NOT_UNDERSTOOD;
  return { ok: true, value: { ...key.value, groupId, mentorId } };
}

export interface SentMove extends SentDraftKey {
  studentId: string;
  toGroupId: string;
}

export interface MoveInput extends DraftKey {
  studentId: string;
  toGroupId: string;
}

export function parseMove(sent: SentMove): Parsed<MoveInput> {
  const key = parseDraftKey(sent);
  if (!key.ok) return key;
  const { studentId, toGroupId } = sent;
  if (!isUuid(studentId) || !isUuid(toGroupId)) return NOT_UNDERSTOOD;
  return { ok: true, value: { ...key.value, studentId, toGroupId } };
}

type EntryPath = (typeof entryPath.enumValues)[number];

/** Written out here: the table definitions stay out of the browser. */
const ENTRY_PATHS: readonly EntryPath[] = ["regular", "transfer"];

const PROGRAM_ID = /^\d{1,9}$/;
const YEAR = /^\d{4}$/;

function entryPathOf(sent: string): EntryPath | null {
  for (const path of ENTRY_PATHS) if (path === sent) return path;
  return null;
}

export interface SentNewGroup extends SentDraftKey {
  studyProgramId: string;
  cohortYear: string;
  entryPath: string;
  name: string;
}

/** "Tambah kelompok": where the new group stands and its name. */
export interface NewGroupInput extends DraftKey {
  studyProgramId: number;
  cohortYear: number;
  entryPath: EntryPath;
  /** As typed: the rule of a name reads it. */
  name: string;
}

export function parseNewGroup(sent: SentNewGroup): Parsed<NewGroupInput> {
  const key = parseDraftKey(sent);
  if (!key.ok) return key;
  const path = entryPathOf(sent.entryPath);
  const isPlace =
    PROGRAM_ID.test(sent.studyProgramId) && YEAR.test(sent.cohortYear);
  if (!isPlace || path === null) return NOT_UNDERSTOOD;
  return {
    ok: true,
    value: {
      ...key.value,
      studyProgramId: Number(sent.studyProgramId),
      cohortYear: Number(sent.cohortYear),
      entryPath: path,
      name: sent.name,
    },
  };
}

export interface SentRename extends SentDraftKey {
  groupId: string;
  name: string;
}

/** "Ubah nama": the group and its new name. */
export interface RenameInput extends DraftKey {
  groupId: string;
  /** As typed: the rule of a name reads it. */
  name: string;
}

export function parseRename(sent: SentRename): Parsed<RenameInput> {
  const key = parseDraftKey(sent);
  if (!key.ok) return key;
  const { groupId, name } = sent;
  if (!isUuid(groupId)) return NOT_UNDERSTOOD;
  return { ok: true, value: { ...key.value, groupId, name } };
}

export interface SentGroupKey extends SentDraftKey {
  groupId: string;
}

/** A change that names one group of the draft and nothing more. */
export interface GroupKey extends DraftKey {
  groupId: string;
}

export function parseGroupKey(sent: SentGroupKey): Parsed<GroupKey> {
  const key = parseDraftKey(sent);
  if (!key.ok) return key;
  if (!isUuid(sent.groupId)) return NOT_UNDERSTOOD;
  return { ok: true, value: { ...key.value, groupId: sent.groupId } };
}
