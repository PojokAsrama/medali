import type { accounts } from "@/db/schema";
import { groupName, type ShownGroup } from "@/ui/group-code";
import { mentorLabel } from "@/ui/mentor-label";

const NO_MENTOR_WORDS = "belum ada pengasuh";

/**
 * The groups "Pindahkan ke…" offers for a member of a group: every other
 * group of the draft of the member's angkatan, of any program studi or
 * jalur. A group holds one angkatan.
 */
export function moveTargets<G extends { id: string; cohortYear: number }>(
  groups: G[],
  fromGroupId: string,
  cohortYear: number,
): G[] {
  if (!groups.some((group) => group.id === fromGroupId)) return [];
  return groups.filter(
    (group) => group.id !== fromGroupId && group.cohortYear === cohortYear,
  );
}

type MentorName = Pick<typeof accounts.$inferSelect, "name" | "title">;

/**
 * How "Pindahkan ke…" names a group: by the name it is shown by, with
 * its mentor, so staff move a student by choosing a mentor.
 */
export function moveTargetLabel(
  group: ShownGroup & { mentor: MentorName | null },
): string {
  const mentor = group.mentor ? mentorLabel(group.mentor) : NO_MENTOR_WORDS;
  return `${groupName(group)} · ${mentor}`;
}
