/** A group a regrouping forms anew, as its summary reads it. */
export interface SummaryOldGroup {
  id: string;
  /** What the group is shown by. */
  name: string;
  /** The mentor of today as shown, or null for a group without one. */
  mentor: string | null;
  /** The meetings that stay with its mentor and have no list yet. */
  notFilled: readonly number[];
  /** Its Aktif members. */
  studentIds: readonly string[];
}

/** A group of the draft. */
export interface SummaryNewGroup {
  id: string;
  name: string;
  studentIds: readonly string[];
}

/** How many students go from one group to one other. */
export interface GroupMove {
  key: string;
  /** Null for students who had no group. */
  from: string | null;
  /** Null for students who have no new group yet. */
  to: string | null;
  students: number;
}

/** An old group whose mentor still has lists to fill in. */
export interface MissingLists {
  groupId: string;
  group: string;
  mentor: string | null;
  meetings: number[];
}

export interface RegroupSummary {
  /** By old group, those who had none last; then by new group. */
  moves: GroupMove[];
  /** Students of the old groups who have no new group yet. */
  withoutGroup: number;
  /** Students who had no group and get one. */
  added: number;
  missing: MissingLists[];
}

function movesFrom(
  old: Pick<SummaryOldGroup, "id" | "name" | "studentIds">,
  newGroups: readonly SummaryNewGroup[],
): GroupMove[] {
  const moves: GroupMove[] = [];
  let left = old.studentIds.length;
  for (const group of newGroups) {
    const students = group.studentIds.filter((id) =>
      old.studentIds.includes(id),
    ).length;
    if (students === 0) continue;
    left -= students;
    const key = `${old.id} ${group.id}`;
    moves.push({ key, from: old.name, to: group.name, students });
  }
  if (left > 0) {
    moves.push({ key: old.id, from: old.name, to: null, students: left });
  }
  return moves;
}

function addedTo(
  newGroups: readonly SummaryNewGroup[],
  oldGroups: readonly SummaryOldGroup[],
): GroupMove[] {
  const regrouped = new Set(oldGroups.flatMap((group) => group.studentIds));
  const moves: GroupMove[] = [];
  for (const { id, name, studentIds } of newGroups) {
    const students = studentIds.filter((one) => !regrouped.has(one)).length;
    if (students > 0) moves.push({ key: id, from: null, to: name, students });
  }
  return moves;
}

function countOf(moves: GroupMove[]): number {
  return moves.reduce((sum, move) => sum + move.students, 0);
}

/**
 * What a regrouping would do once it is fixed: who goes from which group
 * to which, who has no new group yet, and whose lists are not complete.
 */
export function regroupSummary(
  oldGroups: readonly SummaryOldGroup[],
  newGroups: readonly SummaryNewGroup[],
): RegroupSummary {
  const moved = oldGroups.flatMap((group) => movesFrom(group, newGroups));
  const added = addedTo(newGroups, oldGroups);
  const missing: MissingLists[] = [];
  for (const { id, name, mentor, notFilled } of oldGroups) {
    if (notFilled.length === 0) continue;
    missing.push({
      groupId: id,
      group: name,
      mentor,
      meetings: [...notFilled],
    });
  }
  return {
    moves: [...moved, ...added],
    withoutGroup: countOf(moved.filter((move) => move.to === null)),
    added: countOf(added),
    missing,
  };
}
