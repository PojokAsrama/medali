import type { students } from "@/db/schema";

type Student = typeof students.$inferSelect;

/** Where a student belongs and a group stands: the program studi and jalur. */
type Place = Pick<Student, "studyProgramId" | "entryPath">;

/** What the count reads of a student who waits for a group. */
export type PlacedStudent = Place & Pick<Student, "id" | "cohortYear">;

/** What the count reads of a member of a group of a draft. */
interface PlacedMember {
  id: string;
  /**
   * The program studi and jalur a member added by hand to a group of
   * another had then. Left out or null, the member stands in the place
   * of their group.
   */
  placedIn?: Place | null;
}

/** What the count reads of a group of a draft. */
export interface PlacedGroup extends Place {
  /** The one angkatan the group holds, as its code shows. */
  cohortYear: number;
  members: PlacedMember[];
}

/** The students of an angkatan that its draft does not place rightly. */
export interface DraftStudentCounts {
  /** Waiting students who are in no group of the draft. */
  outsideDraft: number;
  /** Members whose program studi or jalur changed after they were placed. */
  inWrongGroup: number;
  /** Members of another angkatan than their group. */
  inOtherCohort: number;
}

/** Where each member was placed and the angkatan of their group. */
interface MemberPlace {
  place: Place;
  cohortYear: number;
}

/** Where each member was placed: by hand, or else in the place of their group. */
function placeOfEachMember(groups: PlacedGroup[]): Map<string, MemberPlace> {
  const placeOf = new Map<string, MemberPlace>();
  for (const group of groups) {
    for (const member of group.members) {
      placeOf.set(member.id, {
        place: member.placedIn ?? group,
        cohortYear: group.cohortYear,
      });
    }
  }
  return placeOf;
}

function isInPlace(student: Place, group: Place): boolean {
  return (
    student.studyProgramId === group.studyProgramId &&
    student.entryPath === group.entryPath
  );
}

/**
 * Counts the students who wait for a group and whom the draft would leave
 * out, or holds in a group though their program studi or jalur changed
 * after they were placed there. Both happen only after the groups were
 * formed: a student joined the angkatan or became Aktif again, or their
 * program studi or jalur was changed. A member added by hand to a group
 * of another program studi or jalur is in place while their own stays as
 * it was then. A member of another angkatan than their group is counted
 * apart: a group holds one angkatan, the one its code shows. A member
 * who does not wait any more is not counted here: the penetapan itself
 * checks that.
 */
export function countDraftStudents(
  groups: PlacedGroup[],
  waiting: PlacedStudent[],
): DraftStudentCounts {
  const placeOf = placeOfEachMember(groups);
  const counts = { outsideDraft: 0, inWrongGroup: 0, inOtherCohort: 0 };
  for (const student of waiting) {
    const placed = placeOf.get(student.id);
    if (placed === undefined) {
      counts.outsideDraft += 1;
      continue;
    }
    if (!isInPlace(student, placed.place)) counts.inWrongGroup += 1;
    if (student.cohortYear !== placed.cohortYear) counts.inOtherCohort += 1;
  }
  return counts;
}

/** The waiting students that no group of the draft holds, in their order. */
export function studentsOutside<S extends PlacedStudent>(
  groups: PlacedGroup[],
  waiting: S[],
): S[] {
  const placeOf = placeOfEachMember(groups);
  return waiting.filter((student) => !placeOf.has(student.id));
}
