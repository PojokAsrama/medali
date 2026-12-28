import type { DraftMember, Place } from "./stored-assignment";

function isSamePlace(one: Place, other: Place): boolean {
  return (
    one.studyProgramId === other.studyProgramId &&
    one.entryPath === other.entryPath
  );
}

/**
 * What a member added by hand to a group keeps: their own program studi
 * and jalur when the group is of another, so the check of the draft can
 * tell later whether those changed; nothing when it is of their own.
 */
export function placedByHand(student: Place, group: Place): Place | null {
  if (isSamePlace(student, group)) return null;
  return {
    studyProgramId: student.studyProgramId,
    entryPath: student.entryPath,
  };
}

/** The students of one other group, as "Tambah anggota" offers them. */
export interface MemberChoiceGroup {
  groupName: string;
  students: { id: string; label: string }[];
}

interface OfferingGroup {
  id: string;
  /** The name the group is shown by. */
  shownName: string;
  members: Pick<DraftMember, "id" | "name" | "nim">[];
}

/** Where "Tambah anggota" offers the students who are in no kelompok. */
export const OUTSIDE_TITLE = "Belum punya kelompok";

/** Where it offers the members of an old group who have no new one yet. */
export const REGROUPED_TITLE =
  "Anggota kelompok lama, belum masuk kelompok baru";

type OfferedStudent = OfferingGroup["members"][number];

/** A student in no group of the draft who may be added to one. */
export interface OutsideStudent extends OfferedStudent {
  /** Whether they are in a kelompok that a regrouping forms anew. */
  isRegrouped?: boolean;
}

function choiceOf(student: OfferedStudent) {
  return { id: student.id, label: `${student.name} · ${student.nim}` };
}

/**
 * "Tambah anggota" of a group: first the students who are in no group of
 * the draft, those of an old group before those who wait for one, then the members of each other group of
 * the draft, of any program studi or jalur, by group in the order of the
 * draft, of any angkatan. A group with no other members offers nothing.
 */
export function memberChoices(
  groups: OfferingGroup[],
  groupId: string,
  outside: OutsideStudent[] = [],
): MemberChoiceGroup[] {
  const to = groups.find((group) => group.id === groupId);
  if (!to) return [];
  const choices: MemberChoiceGroup[] = [];
  const regrouped = outside.filter((student) => student.isRegrouped);
  const waiting = outside.filter((student) => !student.isRegrouped);
  for (const [title, students] of [
    [REGROUPED_TITLE, regrouped],
    [OUTSIDE_TITLE, waiting],
  ] as const) {
    if (students.length === 0) continue;
    choices.push({ groupName: title, students: students.map(choiceOf) });
  }
  for (const group of groups) {
    if (group.id === to.id || group.members.length === 0) continue;
    choices.push({
      groupName: group.shownName,
      students: group.members.map(choiceOf),
    });
  }
  return choices;
}
