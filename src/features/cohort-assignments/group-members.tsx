import shared from "@/ui/data-screen.module.css";
import { groupName } from "@/ui/group-code";
import { memberChoices } from "./add-member";
import { AddMemberSelect } from "./add-member-select";
import styles from "./cohort-assignments.module.css";
import type { ShownKey } from "./draft-change-input";
import { moveTargetLabel, moveTargets } from "./move-member";
import { MoveSelect, type MoveTarget } from "./move-select";
import type { DraftGroup, DraftMember } from "./stored-assignment";

const SEX_WORDS: Record<DraftMember["sex"], string> = {
  male: "putra",
  female: "putri",
};

/** What stands under the name of a member. */
function memberFacts(member: DraftMember): string {
  const facts = [
    member.nim,
    SEX_WORDS[member.sex],
    member.province,
    member.className,
  ];
  return facts.filter((fact) => fact !== null).join(" · ");
}

/** What moving a member of a draft needs. */
interface MoveOffer {
  /** The draft the members are shown with. */
  shown: ShownKey;
  /** Every group of the draft. */
  groups: DraftGroup[];
  /** The students of the Tahapan who are in no group of the draft. */
  outside: Pick<DraftMember, "id" | "name" | "nim" | "cohortYear">[];
}

function moveTargetsOf(
  group: DraftGroup,
  move: MoveOffer | undefined,
  member: DraftMember,
): MoveTarget[] {
  if (move === undefined) return [];
  return moveTargets(move.groups, group.id, member.cohortYear).map(
    (target) => ({
      id: target.id,
      label: moveTargetLabel(target),
    }),
  );
}

function AddMember({ group, move }: { group: DraftGroup; move: MoveOffer }) {
  const offering = move.groups.map((one) => ({
    ...one,
    shownName: groupName(one),
  }));
  return (
    <AddMemberSelect
      shown={move.shown}
      groupId={group.id}
      groupName={groupName(group)}
      choices={memberChoices(offering, group.id, move.outside)}
    />
  );
}

/**
 * "Anggota": the members of one group of a penetapan by name. In a draft
 * the group has "Tambah anggota" to take a new student who is in no
 * group or a student of any other group,
 * and each member has every other group to move to; in a fixed penetapan they are to read only. Shown
 * only to an account that prepares the penetapan.
 */
export function GroupMembers({
  group,
  move,
}: {
  group: DraftGroup;
  /** Left out where no member may be moved: a fixed penetapan. */
  move?: MoveOffer;
}) {
  return (
    <>
      {move !== undefined && <AddMember group={group} move={move} />}
      {group.members.length === 0 ? (
        <p className={shared.empty}>Kelompok ini belum punya anggota.</p>
      ) : (
        <MemberList group={group} move={move} />
      )}
    </>
  );
}

function MemberList({
  group,
  move,
}: {
  group: DraftGroup;
  move: MoveOffer | undefined;
}) {
  return (
    <ul className={styles.members}>
      {group.members.map((member) => (
        <MemberRow key={member.id} group={group} move={move} member={member} />
      ))}
    </ul>
  );
}

function MemberRow({
  group,
  move,
  member,
}: {
  group: DraftGroup;
  move: MoveOffer | undefined;
  member: DraftMember;
}) {
  const targets = moveTargetsOf(group, move, member);
  return (
    <li className={styles.member}>
      <div>
        <b>{member.name}</b>
        <small className={shared.detail}>{memberFacts(member)}</small>
      </div>
      {move !== undefined && targets.length > 0 && (
        <MoveSelect
          shown={move.shown}
          studentId={member.id}
          studentName={member.name}
          targets={targets}
        />
      )}
    </li>
  );
}
