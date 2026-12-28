import type { RowLimit } from "@/auth/access";
import { database } from "@/db/database";
import type { AssignmentKey } from "./assignment-key";
import { statusAfter } from "./assignment-steps";
import { CancelButton } from "./cancel-button";
import styles from "./cohort-assignments.module.css";
import { checkOfGroups, type DraftCheck } from "./draft-check";
import { DraftGroupsPanel } from "./draft-groups-panel";
import { studentsOutside } from "./draft-students";
import { droppedWords } from "./dropped-members";
import { FixingPanel } from "./fixing-panel";
import { FormingPanel } from "./forming-panel";
import { groupPlaces } from "./group-places";
import { IntakePanel } from "./intake-panel";
import { intakeSummary } from "./intake-summary";
import { readLiveNumbers } from "./live-groups";
import { readMentorPool } from "./mentor-pool";
import { MentorStepPanel } from "./mentor-step-panel";
import { OneSaveAtATime } from "./one-save";
import { ProcessLog } from "./process-log";
import { readAssignment, type StoredAssignment } from "./stored-assignment";
import { readWaitingStudents, type WaitingStudent } from "./waiting-students";

/** Steps 1 and 2, for an account that prepares the penetapan. */
function PrepareSteps({
  stage,
  waiting,
  assignment,
}: {
  stage: number;
  waiting: WaitingStudent[];
  assignment: StoredAssignment | null;
}) {
  return (
    <>
      <IntakePanel
        stage={stage}
        summary={intakeSummary(waiting)}
        status={assignment?.status ?? null}
      />
      <FormingPanel
        stage={stage}
        version={assignment?.version ?? 0}
        status={assignment?.status ?? null}
      />
    </>
  );
}

/**
 * Step 3, with the mentors that may be chosen read for it, and the
 * numbers of the groups in force that a new group is numbered after.
 */
async function MentorStep({
  assignment,
  check,
  outside,
  openGroupId,
}: {
  assignment: StoredAssignment;
  check: DraftCheck;
  outside: WaitingStudent[];
  openGroupId: string | null;
}) {
  const db = database();
  const [pool, liveNumbers] = await Promise.all([
    readMentorPool(db),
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

/**
 * The groups to read only. "Riwayat proses" names the staff who prepared
 * the penetapan, and "Anggota" names the members of a group, so only an
 * account that prepares one sees them. A fixed one has "Batalkan
 * penetapan" for an account that may fix.
 */
export function SavedGroups({
  assignment,
  mayPrepare,
  mayFix,
  openGroupId,
}: {
  assignment: StoredAssignment;
  mayPrepare: boolean;
  mayFix: boolean;
  openGroupId: string | null;
}) {
  const { stage, round, version, status } = assignment;
  const mayCancel = mayFix && statusAfter(status, "cancel") !== null;
  return (
    <DraftGroupsPanel
      assignment={assignment}
      openGroupId={mayPrepare ? openGroupId : undefined}
      action={
        mayCancel ? (
          <CancelButton shown={{ stage, round, version }} />
        ) : undefined
      }
    >
      {mayPrepare && <ProcessLog log={assignment.log} />}
    </DraftGroupsPanel>
  );
}

/** Steps 3 and 4, with a note when students left the draft. */
function DraftSteps({
  assignment,
  waiting,
  mayFix,
  openGroupId,
}: {
  assignment: StoredAssignment;
  waiting: WaitingStudent[];
  mayFix: boolean;
  openGroupId: string | null;
}) {
  const check = checkOfGroups(assignment.groups, waiting);
  return (
    <>
      {assignment.dropped > 0 && (
        <p className={styles.held} role="status">
          {droppedWords(assignment.dropped)}
        </p>
      )}
      <MentorStep
        assignment={assignment}
        check={check}
        outside={studentsOutside(assignment.groups, waiting)}
        openGroupId={openGroupId}
      />
      <FixingPanel
        assignment={assignment}
        isComplete={check.isComplete}
        mayFix={mayFix}
      />
    </>
  );
}

/**
 * What the tab shows of the chosen Tahapan in the running period. An
 * account that prepares gets the steps while the Tahapan is not fixed, with the groups to
 * change in step 3 and the penetapan in step 4, and a note when students
 * left the draft. Any other is told who
 * prepares, and sees the groups that are saved to read only, as far as
 * the limit lets the account see them; so does everyone once the
 * Tahapan is fixed, and then an account that prepares has "Anggota" to
 * read the members of a group. "Riwayat proses" is read only for an
 * account that prepares, the only one it is shown to.
 */
export async function OpenCohort({
  assignmentKey,
  limit,
  mayPrepare,
  mayFix,
  openGroupId,
}: {
  /** The chosen Tahapan, in the running period. */
  assignmentKey: AssignmentKey;
  limit: RowLimit;
  mayPrepare: boolean;
  /** Whether the account may fix the penetapan, or only submits it. */
  mayFix: boolean;
  /** The group whose members the address asks to show, if any. */
  openGroupId: string | null;
}) {
  const db = database();
  const { stage } = assignmentKey;
  const assignment = await readAssignment(db, limit, assignmentKey, mayPrepare);
  const status = assignment?.status ?? null;
  const showsSteps = mayPrepare && statusAfter(status, "form") !== null;
  const waiting = showsSteps ? await readWaitingStudents(db, limit, stage) : [];
  const formed = assignment && assignment.groups.length > 0 ? assignment : null;
  return (
    // Made anew for each Tahapan, so nothing said of one shows on another.
    <OneSaveAtATime key={stage}>
      {showsSteps && (
        <PrepareSteps stage={stage} waiting={waiting} assignment={assignment} />
      )}
      {formed && showsSteps && (
        <DraftSteps
          assignment={formed}
          waiting={waiting}
          mayFix={mayFix}
          openGroupId={openGroupId}
        />
      )}
      {formed && !showsSteps && (
        <SavedGroups
          assignment={formed}
          mayPrepare={mayPrepare}
          mayFix={mayFix}
          openGroupId={openGroupId}
        />
      )}
    </OneSaveAtATime>
  );
}
