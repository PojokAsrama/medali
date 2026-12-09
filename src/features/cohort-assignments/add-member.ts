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
  /** The one angkatan the group holds. */
  cohortYear: number;
  members: Pick<DraftMember, "id" | "name" | "nim" | "cohortYear">[];
}

/** Where "Tambah anggota" offers the new students who are in no group. */
export const OUTSIDE_TITLE = "Belum punya kelompok";

type OfferedStudent = OfferingGroup["members"][number];

function choiceOf(student: OfferedStudent) {
  return { id: student.id, label: `${student.name} · ${student.nim}` };
}

/**
 * "Tambah anggota" of a group: first the new students of the Tahapan who
 * are in no group of the draft, then the members of each other group of
 * the draft, of any program studi or jalur, by group in the order of the
 * draft. Only students of the angkatan of the group are offered: a group
 * holds one. A group with none of them offers nothing.
 */
export function memberChoices(
  groups: OfferingGroup[],
  groupId: string,
  outside: OfferedStudent[] = [],
): MemberChoiceGroup[] {
  const to = groups.find((group) => group.id === groupId);
  if (!to) return [];
  const ofCohort = (students: OfferedStudent[]) =>
    students.filter((student) => student.cohortYear === to.cohortYear);
  const choices: MemberChoiceGroup[] = [];
  const fromOutside = ofCohort(outside);
  if (fromOutside.length > 0) {
    choices.push({
      groupName: OUTSIDE_TITLE,
      students: fromOutside.map(choiceOf),
    });
  }
  for (const group of groups) {
    const members = ofCohort(group.members);
    if (group.id === groupId || members.length === 0) continue;
    choices.push({
      groupName: group.shownName,
      students: members.map(choiceOf),
    });
  }
  return choices;
}
