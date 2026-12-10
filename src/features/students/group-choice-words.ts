import { STAGES } from "@/academic-periods/stages";
import { groupName } from "@/ui/group-code";
import { GROUP_MAX } from "@/ui/group-size";
import type { GroupChoice } from "./mentor-group-choices";

/** The value of the choice "Belum ditetapkan": no group. */
export const NO_GROUP = "";

export const NO_GROUP_WORDS = "Belum ditetapkan";

/** The Tahapan, program studi and jalur as the form holds them. */
export interface ChosenPlace {
  stage: string;
  studyProgramId: string;
  entryPath: string;
}

/** The groups of the Tahapan, program studi and jalur chosen in the form. */
export function fittingGroups(
  groups: GroupChoice[],
  chosen: ChosenPlace,
): GroupChoice[] {
  return groups.filter(
    (group) =>
      String(group.stage) === chosen.stage &&
      String(group.studyProgramId) === chosen.studyProgramId &&
      group.entryPath === chosen.entryPath,
  );
}

/**
 * The group the choice stands on: the one chosen while it still fits, and
 * no group once the Tahapan, program studi or jalur moved away from it.
 */
export function keptGroupId(chosenId: string, fitting: GroupChoice[]): string {
  const stillFits = fitting.some((group) => group.id === chosenId);
  return stillFits ? chosenId : NO_GROUP;
}

/** A group as the choice names it: its code, its mentor and its size. */
export function groupChoiceWords(group: GroupChoice): string {
  const mentor = group.mentorName ?? "-";
  return `${groupName(group)} · ${mentor} · ${group.members} anggota`;
}

/**
 * What is said under a chosen group that is full: one that holds 35 Aktif
 * members or more. Null for a group with room, for no group, and for the
 * group the student is already in, which gains nobody. The student may
 * still be saved in a full group.
 */
export function fullGroupWarning(
  chosen: GroupChoice | undefined,
  savedGroupId: string,
): string | null {
  if (chosen === undefined) return null;
  if (chosen.id === savedGroupId) return null;
  if (chosen.members < GROUP_MAX) return null;
  return `Kelompok ini sudah berisi ${chosen.members} anggota aktif, dari biasanya paling banyak ${GROUP_MAX}. Data tetap bisa disimpan, atau pilih kelompok lain.`;
}

const GROUPS_OFFERED =
  "Pilih kelompok yang sudah ada untuk tahapan, prodi, dan jalur ini, atau biarkan kosong untuk diatur lewat Pengasuh > Penetapan angkatan baru.";

const STAGE_WORDS: readonly string[] = STAGES;

const CHOOSE_STAGE_FIRST =
  "Pilih tahapan dulu untuk melihat kelompok yang bisa dipilih.";

function pathWords(entryPath: string): string {
  return entryPath === "transfer" ? "alih program" : "reguler";
}

/** The line under the choice. `programName` is the program studi chosen. */
export function groupHint(
  fitting: GroupChoice[],
  chosen: ChosenPlace,
  programName: string,
): string {
  if (fitting.length > 0) return GROUPS_OFFERED;
  const stage = STAGE_WORDS[Number(chosen.stage) - 1];
  if (stage === undefined) return CHOOSE_STAGE_FIRST;
  const place = `${stage} ${programName} ${pathWords(chosen.entryPath)}`;
  return `Belum ada kelompok untuk tahap ${place}. Kelompok dibentuk lewat Pengasuh > Penetapan angkatan baru.`;
}
