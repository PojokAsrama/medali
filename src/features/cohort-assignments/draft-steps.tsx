import type { ReactNode } from "react";
import { database } from "@/db/database";
import type { OutsideStudent } from "./add-member";
import type { AssignmentKey } from "./assignment-key";
import styles from "./cohort-assignments.module.css";
import { checkOfGroups, type DraftCheck } from "./draft-check";
import { studentsOutside } from "./draft-students";
import { droppedWords } from "./dropped-members";
import { FixingPanel } from "./fixing-panel";
import { groupPlaces } from "./group-places";
import { readLiveNumbers } from "./live-groups";
import { readMentorPool } from "./mentor-pool";
import { MentorStepPanel } from "./mentor-step-panel";
import type { PlaceableStudents } from "./placeable-students";
import type { StoredAssignment } from "./stored-assignment";
import type { WaitingStudent } from "./waiting-students";

/**
 * Step 3, with the mentors that may be chosen read for it, and the
 * numbers of the groups in force that a new group is numbered after.
 */
async function MentorStep({
  assignmentKey,
  assignment,
  check,
  outside,
  openGroupId,
}: {
  assignmentKey: AssignmentKey;
  assignment: StoredAssignment;
  check: DraftCheck;
  outside: (WaitingStudent & OutsideStudent)[];
  openGroupId: string | null;
}) {
  const db = database();
  const [pool, liveNumbers] = await Promise.all([
    readMentorPool(db, assignmentKey),
    readLiveNumbers(db, assignment.stage),
  ]);
  return (
    <MentorStepPanel
      assignment={assignment}
      check={check}
      pool={pool}
      places={groupPlaces(
        assignment.stage,
        assignment.groups,
        liveNumbers,
        outside,
      )}
      outside={outside}
      openGroupId={openGroupId}
    />
  );
}

/** Steps 3 and 4, with a note when students left the draft. */
export function DraftSteps({
  assignmentKey,
  assignment,
  allowed,
  needed,
  mayFix,
  openGroupId,
  children,
}: PlaceableStudents & {
  assignmentKey: AssignmentKey;
  assignment: StoredAssignment;
  mayFix: boolean;
  openGroupId: string | null;
  /** What stands between the two steps. */
  children?: ReactNode;
}) {
  const check = checkOfGroups(assignment.groups, allowed, needed);
  const neededIds = new Set(needed.map((student) => student.id));
  const students = allowed.map((student) => ({
    ...student,
    isRegrouped: assignment.round > 0 && neededIds.has(student.id),
  }));
  return (
    <>
      {assignment.dropped > 0 && (
        <p className={styles.held} role="status">
          {droppedWords(assignment.dropped)}
        </p>
      )}
      <MentorStep
        assignmentKey={assignmentKey}
        assignment={assignment}
        check={check}
        outside={studentsOutside(assignment.groups, students)}
        openGroupId={openGroupId}
      />
      {children}
      <FixingPanel
        assignment={assignment}
        isComplete={check.isComplete}
        mayFix={mayFix}
      />
    </>
  );
}
