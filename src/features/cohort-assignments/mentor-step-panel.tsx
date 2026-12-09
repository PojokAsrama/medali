import shared from "@/ui/data-screen.module.css";
import { groupName } from "@/ui/group-code";
import { AddGroupButton } from "./add-group-button";
import styles from "./cohort-assignments.module.css";
import { DeleteGroupButton } from "./delete-group-button";
import type { ShownKey } from "./draft-change-input";
import type { DraftCheck } from "./draft-check";
import { DraftCheckNote } from "./draft-check-note";
import { FillMentorsButton } from "./fill-mentors-button";
import { countNotOffered } from "./fix-check";
import { GroupFactCells, GroupFactTitles } from "./group-fact-cells";
import { GroupMembers } from "./group-members";
import type { GroupPlace } from "./group-places";
import { MembersLink } from "./members-link";
import {
  mentorOptions,
  type PoolMentor,
  SAME_JURUSAN_MARK,
} from "./mentor-options";
import { MentorSelect } from "./mentor-select";
import { RenameGroupButton } from "./rename-group-button";
import type {
  DraftGroup,
  DraftMember,
  StoredAssignment,
} from "./stored-assignment";

const COLUMNS = 5;

interface StepProps {
  /** The draft the step is shown with. */
  shown: ShownKey;
  groups: DraftGroup[];
  /** The new students of the angkatan who are in no group of the draft. */
  outside: Pick<DraftMember, "id" | "name" | "nim" | "cohortYear">[];
  /** The mentors that may be chosen for the angkatan. */
  pool: PoolMentor[];
  /** The group whose members are shown, if any. */
  openGroupId: string | null;
}

function GroupRow({ group, ...step }: StepProps & { group: DraftGroup }) {
  const { shown, groups, outside, pool, openGroupId } = step;
  const isOpen = group.id === openGroupId;
  return (
    <>
      <tr>
        <GroupFactCells group={group} />
        <td data-title="Pengasuh">
          <MentorSelect
            shown={shown}
            groupId={group.id}
            groupCode={groupName(group)}
            chosenId={group.mentor?.id ?? null}
            options={mentorOptions(
              pool,
              group.programName,
              group.mentor,
              chosenIds(groups),
            )}
          />
        </td>
        <td>
          <div className={styles.groupActions}>
            <MembersLink
              stage={shown.stage}
              groupId={group.id}
              isOpen={isOpen}
            />
            <RenameGroupButton
              shown={shown}
              groupId={group.id}
              name={groupName(group)}
            />
            <DeleteGroupButton
              shown={shown}
              groupId={group.id}
              name={groupName(group)}
              hasMembers={group.members.length > 0}
            />
          </div>
        </td>
      </tr>
      {isOpen && (
        <tr>
          <td colSpan={COLUMNS}>
            <GroupMembers group={group} move={{ shown, groups, outside }} />
          </td>
        </tr>
      )}
    </>
  );
}

function chosenCount(groups: DraftGroup[]): number {
  return groups.filter((group) => group.mentor !== null).length;
}

/** The mentor of each group of the draft that has one. */
function chosenIds(groups: DraftGroup[]): string[] {
  const ids: string[] = [];
  for (const group of groups) {
    if (group.mentor !== null) ids.push(group.mentor.id);
  }
  return ids;
}

function notOfferedCount(groups: DraftGroup[], pool: PoolMentor[]): number {
  return countNotOffered(
    chosenIds(groups),
    pool.map((mentor) => mentor.id),
  );
}

/**
 * "3. Pengasuh setiap kelompok", for an account that prepares the
 * penetapan: the mentor of each group, "Isi otomatis yang kosong",
 * "Tambah kelompok", "Ubah nama" and "Hapus" of a group, and "Anggota" to
 * see the members of a group and move one. Every change is
 * saved as soon as it is made, so it stands inside `OneSaveAtATime`.
 */
export function MentorStepPanel({
  assignment,
  check,
  pool,
  places,
  outside,
  openGroupId,
}: {
  assignment: Pick<StoredAssignment, "stage" | "version" | "groups">;
  /** What the note under the groups says of the draft. */
  check: DraftCheck;
  pool: PoolMentor[];
  /** Where "Tambah kelompok" may add a group. */
  places: GroupPlace[];
  /** The waiting students of the Tahapan who are in no group of the draft. */
  outside: Pick<DraftMember, "id" | "name" | "nim" | "cohortYear">[];
  openGroupId: string | null;
}) {
  const { stage, version, groups } = assignment;
  const shown = { stage, version };
  const step = { shown, groups, outside, pool, openGroupId };
  return (
    <section className={shared.panel}>
      <div className={styles.panelHead}>
        <div>
          <h2 className={shared.heading}>3. Pengasuh setiap kelompok</h2>
          <p className={styles.sub}>
            {groups.length} kelompok · {chosenCount(groups)} sudah punya
            pengasuh
          </p>
        </div>
        <div className={styles.headActions}>
          <AddGroupButton shown={step.shown} places={places} />
          <FillMentorsButton shown={step.shown} />
        </div>
      </div>
      <div className={shared.tableWrap}>
        <table
          className={`${shared.table} ${shared.stacked} ${shared.titlesAbove}`}
        >
          <thead>
            <tr>
              <GroupFactTitles />
              <th>Pengasuh</th>
              <th>
                <span className={shared.hidden}>Tindakan</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <GroupRow key={group.id} group={group} {...step} />
            ))}
          </tbody>
        </table>
      </div>
      <DraftCheckNote
        check={check}
        notOffered={notOfferedCount(groups, pool)}
      />
      <p className={styles.hint}>
        Tanda {SAME_JURUSAN_MARK} berarti pengasuh dari jurusan yang sama dengan
        program studi kelompok. Setiap pilihan pengasuh dan perpindahan anggota
        langsung disimpan pada draf.
      </p>
    </section>
  );
}
