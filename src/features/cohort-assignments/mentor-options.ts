import { mentorLabel } from "@/ui/mentor-label";
import { choicesForProgram, type MentorCandidate } from "./mentor-choices";

/** A mentor that may be chosen, as the choice of a group names them. */
export interface PoolMentor extends MentorCandidate {
  title: string | null;
}

/** One line of the choice of a mentor for a group. */
export interface MentorOption {
  id: string;
  label: string;
}

/** What marks a mentor of the jurusan of the group's program studi. */
export const SAME_JURUSAN_MARK = "✓";

/** What the choice says of a chosen mentor who may not be chosen any more. */
export const NOT_OFFERED_WORDS = "tidak bisa dipilih lagi";

type Chosen = Pick<PoolMentor, "id" | "name" | "title">;

/** How many groups a mentor holds: in force, of any angkatan, and of the draft. */
function groupsHeld(mentor: PoolMentor, draftMentorIds: string[]): number {
  const ofDraft = draftMentorIds.filter((id) => id === mentor.id).length;
  return mentor.heldCohortYears.length + ofDraft;
}

function optionLabel(
  mentor: PoolMentor,
  isSameJurusan: boolean,
  held: number,
): string {
  let label = `${mentorLabel(mentor)} · ${mentor.unit ?? "-"}`;
  if (held > 0) label = `${label} · ${held} kelompok`;
  return isSameJurusan ? `${label} ${SAME_JURUSAN_MARK}` : label;
}

/**
 * The choice of a mentor for a group of a program studi: the mentors that
 * may be chosen, those of the same jurusan first and marked, each with
 * how many groups they hold. `draftMentorIds` holds the mentor of each
 * group of the draft that has one. A mentor who
 * was chosen and may not be chosen any more stays in the choice, said so,
 * or the choice would show the group as having none.
 */
export function mentorOptions(
  pool: PoolMentor[],
  programName: string,
  chosen: Chosen | null,
  draftMentorIds: string[],
): MentorOption[] {
  const options = choicesForProgram(pool, programName).map((choice) => ({
    id: choice.mentor.id,
    label: optionLabel(
      choice.mentor,
      choice.isSameJurusan,
      groupsHeld(choice.mentor, draftMentorIds),
    ),
  }));
  if (chosen === null) return options;
  if (options.some((option) => option.id === chosen.id)) return options;
  const label = `${mentorLabel(chosen)} (${NOT_OFFERED_WORDS})`;
  return [...options, { id: chosen.id, label }];
}
