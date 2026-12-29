import { and, eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentGroups,
  mentorGroupMembers,
  mentorGroupMentors,
  mentorGroups,
} from "@/db/schema";
import { KEEPS_NUMBER } from "@/mentoring/old-group";
import type { GroupNumber, GroupToFix } from "./fix-check";

/** A group of a draft that becomes a kelompok pengasuhan. */
export interface GroupToStart extends GroupToFix {
  /** The id of the group of the draft. */
  id: string;
  /** Null while the group is shown by its code. */
  name: string | null;
}

/** The numbers the groups in force of a Tahapan and its "Kelompok lama" hold. */
export function readLiveNumbers(
  db: Database,
  stage: number,
): Promise<GroupNumber[]> {
  return db
    .select({
      studyProgramId: mentorGroups.studyProgramId,
      entryPath: mentorGroups.entryPath,
      number: mentorGroups.number,
    })
    .from(mentorGroups)
    .where(and(eq(mentorGroups.stage, stage), KEEPS_NUMBER));
}

/** The Tahapan the groups are of, and the day they start. */
interface GroupStart {
  stage: number;
  startsOn: string;
  /** The regrouping that forms them, or null for a penetapan. */
  formedIn: string | null;
}

async function startLiveGroup(
  tx: Database,
  group: GroupToStart,
  { stage, startsOn, formedIn }: GroupStart,
): Promise<void> {
  const { studyProgramId, entryPath, number, name } = group;
  const [live] = await tx
    .insert(mentorGroups)
    .values({
      studyProgramId,
      entryPath,
      stage,
      number,
      name,
      startsOn,
      formedIn,
    })
    .returning({ id: mentorGroups.id });
  if (!live) throw new Error("The mentor group was not added.");
  await tx
    .insert(mentorGroupMentors)
    .values({ groupId: live.id, mentorId: group.mentorId, startsOn });
  if (group.studentIds.length > 0) {
    const members = group.studentIds.map((studentId) => ({
      studentId,
      groupId: live.id,
    }));
    await tx.insert(mentorGroupMembers).values(members);
  }
  await tx
    .update(cohortAssignmentGroups)
    .set({ mentorGroupId: live.id })
    .where(eq(cohortAssignmentGroups.id, group.id));
}

/**
 * Makes each group of a draft a kelompok pengasuhan in force: the group
 * with its name and the Tahapan of its draft, and its members and its
 * mentor of today, both from "Berlaku mulai".
 * The group of the draft then names the kelompok it became.
 */
export async function startLiveGroups(
  tx: Database,
  groups: GroupToStart[],
  start: GroupStart,
): Promise<void> {
  for (const group of groups) {
    await startLiveGroup(tx, group, start);
  }
}
