import type { mentorGroups } from "@/db/schema";

type MentorGroup = typeof mentorGroups.$inferSelect;

export type GroupCodeParts = Pick<
  MentorGroup,
  "stage" | "entryPath" | "number"
> & {
  /** The code of the group's study program, such as D3PJK. */
  programCode: string;
};

/**
 * The code a kelompok pengasuhan is shown by, such as "KP T1-D3PJK-01"
 * for the first group of Tahapan 1. A group of the alih program jalur
 * has "AJ" before its number.
 */
export function groupCode(group: GroupCodeParts): string {
  const stage = `T${group.stage}`;
  const number = String(group.number).padStart(2, "0");
  if (group.entryPath === "transfer") {
    return `KP ${stage}-${group.programCode}-AJ-${number}`;
  }
  return `KP ${stage}-${group.programCode}-${number}`;
}

/** A group as it is shown: its name, or its code while it has none. */
export type ShownGroup = GroupCodeParts & Pick<MentorGroup, "name">;

/**
 * What a kelompok pengasuhan is shown by everywhere: the name staff gave
 * it, or else its code.
 */
export function groupName(group: ShownGroup): string {
  return group.name ?? groupCode(group);
}
