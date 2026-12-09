import {
  countDraftStudents,
  type DraftStudentCounts,
  type PlacedGroup,
  type PlacedStudent,
} from "./draft-students";
import { notOfferedWords } from "./fix-check";

/** What the check reads of a group being prepared. */
export interface GroupToCheck {
  mentorId: string | null;
  /** How many students the group holds. */
  members: number;
}

/** What stands in the way of a penetapan. */
export interface DraftCheck {
  /** How many groups have no mentor yet. */
  withoutMentor: number;
  /** How many groups hold no student. */
  withoutMembers: number;
  /** How many waiting students of the angkatan are in no group. */
  studentsOutside: number;
  /** How many members changed program studi or jalur after they were placed. */
  membersInWrongGroup: number;
  /** How many members are of another angkatan than their group. */
  membersInOtherCohort: number;
  /** Whether the penetapan may be submitted and fixed. */
  isComplete: boolean;
}

/**
 * Checks the groups of a penetapan. It may be submitted and fixed only
 * when it has groups, every group has a mentor and at least one member,
 * one mentor may hold several groups, every waiting student of the
 * Tahapan is in a group, no member changed program studi or jalur after
 * they were placed, and every member is of the angkatan of their group. A group of any size holds nothing back.
 */
export function checkDraft(
  groups: GroupToCheck[],
  students: DraftStudentCounts,
): DraftCheck {
  const found = {
    withoutMentor: groups.filter((g) => g.mentorId === null).length,
    withoutMembers: groups.filter((g) => g.members === 0).length,
    studentsOutside: students.outsideDraft,
    membersInWrongGroup: students.inWrongGroup,
    membersInOtherCohort: students.inOtherCohort,
  };
  const nothingFound = Object.values(found).every((count) => count === 0);
  return {
    ...found,
    isComplete: groups.length > 0 && nothingFound,
  };
}

/** A group as it is stored, with the mentor chosen for it and its members. */
interface StoredGroup extends PlacedGroup {
  mentor: { id: string } | null;
}

/**
 * The check of the groups of a draft as they are saved, against the
 * students of the angkatan who wait for a group today.
 */
export function checkOfGroups(
  groups: StoredGroup[],
  waiting: PlacedStudent[],
): DraftCheck {
  return checkDraft(
    groups.map((group) => ({
      mentorId: group.mentor?.id ?? null,
      members: group.members.length,
    })),
    countDraftStudents(groups, waiting),
  );
}

/** What the draft says when nothing stands in the way of its penetapan. */
export const READY_WORDS =
  "Semua kelompok sudah punya pengasuh dan siap ditetapkan.";

/** One sentence for each thing that holds the penetapan back. */
function heldBackWords(check: DraftCheck): string[] {
  const words: string[] = [];
  if (check.withoutMentor > 0) {
    words.push(`${check.withoutMentor} kelompok belum punya pengasuh.`);
  }
  if (check.withoutMembers > 0) {
    words.push(
      `${check.withoutMembers} kelompok tidak punya anggota. Isi lewat "Tambah anggota", atau hapus kelompok itu.`,
    );
  }
  if (check.studentsOutside > 0) {
    words.push(
      `${check.studentsOutside} mahasiswa tahapan ini belum masuk kelompok mana pun pada draf. Tambahkan lewat "Tambah anggota", atau unggah berkas kelompok lagi.`,
    );
  }
  if (check.membersInWrongGroup > 0) {
    words.push(
      `${check.membersInWrongGroup} mahasiswa pada draf sudah berganti program studi atau jalur. Pindahkan ke kelompok yang sesuai, atau unggah berkas kelompok lagi.`,
    );
  }
  if (check.membersInOtherCohort > 0) {
    words.push(
      `${check.membersInOtherCohort} mahasiswa pada draf berbeda angkatan dengan kelompoknya. Pindahkan ke kelompok angkatannya, atau unggah berkas kelompok lagi.`,
    );
  }
  return words;
}

const HELD_BACK = "Draf belum bisa diajukan atau ditetapkan.";

/**
 * What a submit or a penetapan of a draft that is not complete is told,
 * or null for a draft that may be submitted and fixed.
 */
export function whatHoldsBack(check: DraftCheck): string | null {
  if (check.isComplete) return null;
  return [HELD_BACK, ...heldBackWords(check)].join(" ");
}

/**
 * Whether the note may call the draft ready to be fixed. A mentor who can
 * no longer be chosen stops "Tetapkan", though not "Ajukan".
 */
export function isReadyToFix(check: DraftCheck, notOffered: number): boolean {
  return check.isComplete && notOffered === 0;
}

/**
 * What the note under the groups says of a check, one sentence for each
 * thing found: first what holds the penetapan back, then the mentors on
 * the draft who can no longer be chosen.
 */
export function checkWords(check: DraftCheck, notOffered = 0): string[] {
  const words = heldBackWords(check);
  if (notOffered > 0) words.push(notOfferedWords(notOffered));
  if (isReadyToFix(check, notOffered)) words.push(READY_WORDS);
  return words;
}
