import { groupName } from "@/ui/group-code";
import { mentorLabel } from "@/ui/mentor-label";
import type { AttendanceGroup } from "./attendance-groups";

/** A group as "Kelompok pengasuhan" offers it. */
export interface GroupChoice {
  id: string;
  /** Such as "KP T3-D3PJK-01". */
  code: string;
  /** The mentor of today with the gelar, or a dash for a group without one. */
  mentor: string;
  /** Whether it is a "Kelompok lama". */
  isOld?: boolean;
}

const NO_MENTOR = "-";

/** A group an account may read, as "Kelompok pengasuhan" offers it. */
export function groupChoiceOf(
  group: AttendanceGroup & { old?: unknown },
): GroupChoice {
  const choice = {
    id: group.id,
    code: groupName(group),
    mentor: group.mentor ? mentorLabel(group.mentor) : NO_MENTOR,
  };
  return group.old ? { ...choice, isOld: true } : choice;
}

/** A group as the choice names it: its code, then its mentor of today. */
export function choiceWords(group: GroupChoice): string {
  const words = `${group.code} · ${group.mentor}`;
  return group.isOld ? `${words} · Kelompok lama` : words;
}

/**
 * The groups whose code or mentor name holds the text typed, in the order
 * given. Capitals make no difference. Nothing typed finds every group.
 */
export function matchingGroups(
  groups: readonly GroupChoice[],
  query: string,
): GroupChoice[] {
  const text = query.trim().toLowerCase();
  if (text === "") return [...groups];
  return groups.filter((group) => {
    const inCode = group.code.toLowerCase().includes(text);
    return inCode || group.mentor.toLowerCase().includes(text);
  });
}
