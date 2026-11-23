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

/**
 * "Tambah anggota" of a group: the members of each other group of the
 * draft, of any program studi or jalur, by group in the order of the
 * draft. A group without members offers nothing.
 */
export function memberChoices(
  groups: OfferingGroup[],
  groupId: string,
): MemberChoiceGroup[] {
  const choices: MemberChoiceGroup[] = [];
  for (const group of groups) {
    if (group.id === groupId || group.members.length === 0) continue;
    choices.push({
      groupName: group.shownName,
      students: group.members.map((member) => ({
        id: member.id,
        label: `${member.name} · ${member.nim}`,
      })),
    });
  }
  return choices;
}
