import type { students } from "@/db/schema";

type Student = typeof students.$inferSelect;

/** Where a student belongs and a group stands: the program studi and jalur. */
type Place = Pick<Student, "studyProgramId" | "entryPath">;

/** What the count reads of a student who waits for a group. */
export type PlacedStudent = Place & Pick<Student, "id">;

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
  members: PlacedMember[];
}

/** The students of a Tahapan that its draft does not place rightly. */
export interface DraftStudentCounts {
  /** Students the draft needs who are in none of its groups. */
  outsideDraft: number;
  /** Members whose program studi or jalur changed after they were placed. */
  inWrongGroup: number;
}

/** Where each member was placed: by hand, or else in the place of their group. */
function placeOfEachMember(groups: PlacedGroup[]): Map<string, Place> {
  const placeOf = new Map<string, Place>();
  for (const group of groups) {
    for (const member of group.members) {
      placeOf.set(member.id, member.placedIn ?? group);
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
 * Counts the students the draft needs and would leave out, those who wait
 * for a group unless others are named, or holds in a group though their program studi or jalur changed
 * after they were placed there. Both happen only after the groups were
 * formed: a student joined the Tahapan or became Aktif again, or their
 * program studi or jalur was changed. A member added by hand to a group
 * of another program studi or jalur is in place while their own stays as
 * it was then. A group may hold any angkatan. A member who does not wait
 * any more is not counted here: the penetapan itself checks that.
 */
export function countDraftStudents(
  groups: PlacedGroup[],
  allowed: PlacedStudent[],
  needed: PlacedStudent[] = allowed,
): DraftStudentCounts {
  const placeOf = placeOfEachMember(groups);
  const outsideDraft = studentsOutside(groups, needed).length;
  let inWrongGroup = 0;
  for (const student of allowed) {
    const placed = placeOf.get(student.id);
    if (placed && !isInPlace(student, placed)) inWrongGroup += 1;
  }
  return { outsideDraft, inWrongGroup };
}

/** Of these students, those that no group of the draft holds, in their order. */
export function studentsOutside<S extends PlacedStudent>(
  groups: PlacedGroup[],
  students: S[],
): S[] {
  const placeOf = placeOfEachMember(groups);
  return students.filter((student) => !placeOf.has(student.id));
}
