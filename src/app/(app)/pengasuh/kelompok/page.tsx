import { forbidden } from "next/navigation";
import type { ReactNode } from "react";
import type { RowLimit } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { openPage } from "@/auth/open-page";
import { detailVisibleTo, visibleTo } from "@/auth/visible-students";
import { StudentSanctionBadge } from "@/discipline-penalties/student-sanction-badge";
import { ScoreHistoryPanel } from "@/features/character-assessment/score-history-panel";
import { StudentAchievementPanel } from "@/features/character-assessment/student-achievement-panel";
import { StudentGradePanel } from "@/features/character-grades/student-grade-panel";
import { StudentMentalPanel } from "@/features/counselling/student-mental-panel";
import { baseScoreNow } from "@/features/curriculum/base-score-now";
import { StudentFitnessPanel } from "@/features/fitness/student-fitness-panel";
import { StudentCoachingPanel } from "@/features/guidance/student-coaching-panel";
import { StudentPenaltiesPanel } from "@/features/guidance/student-penalties-panel";
import {
  groupAddress,
  groupListAddress,
  readGroupListParams,
} from "@/features/mentor-groups/group-list-address";
import { GroupListScreen } from "@/features/mentor-groups/group-list-screen";
import { GroupScreen } from "@/features/mentor-groups/group-screen";
import { openEvaluationAddress } from "@/features/mentor-groups/open-evaluation-address";
import { openGroupAddress } from "@/features/mentor-groups/open-group-address";
import { openMemberAddresses } from "@/features/mentor-groups/open-member-address";
import { openMentorAddress } from "@/features/mentor-groups/open-mentor-address";
import { openReplacementAddress } from "@/features/mentor-groups/open-replacement-address";
import { evaluationRowsFor } from "@/features/mentor-groups/visible-evaluations";
import { groupRowsFor } from "@/features/mentor-groups/visible-groups";
import { mentorRowsFor } from "@/features/mentor-groups/visible-mentors";
import { StudentNotesPanel } from "@/features/mentoring/student-notes-panel";
import { noteRowsFor } from "@/features/mentoring/visible-notes";
import { StudentSikuPanel } from "@/features/siku/student-siku-panel";
import { askedDetail } from "@/features/students/asked-detail";
import { StudentDetailDialog } from "@/features/students/student-detail-dialog";
import { NotFoundDialog } from "@/ui/not-found-dialog";

/**
 * The page of one group, with the detail of a member over it when the
 * address asks for one. An account without the right to a student's
 * detail gets no link to it, and is refused when it asks by hand.
 */
async function GroupPage({
  account,
  limit,
  groupId,
  memberPage,
  detailId,
  whenNotFound,
}: {
  account: Account;
  /** Which groups the account may read. */
  limit: RowLimit;
  groupId: string;
  memberPage: number;
  detailId: string | null;
  /** What shows instead when the address names no group. */
  whenNotFound: ReactNode;
}) {
  const detail = await askedDetail(account, detailId);
  // Only for the notes shown in a member's detail. The count on the page
  // of the group does not ask for it: every account that opens the page
  // sees that number.
  const noteLimit = noteRowsFor(account);
  const notesVisible = noteLimit === null ? null : visibleTo(noteLimit);
  return (
    <>
      <GroupScreen
        limit={limit}
        evaluationLimit={evaluationRowsFor(account)}
        evaluateAddress={openEvaluationAddress(account, groupId)}
        replaceAddress={openReplacementAddress(account, groupId)}
        groupId={groupId}
        memberPage={memberPage}
        detailVisible={detailVisibleTo(account)}
        memberAddressOf={openMemberAddresses(
          account.roles,
          groupId,
          memberPage,
        )}
        mentorAddressOf={(mentorId, group) =>
          openMentorAddress(account, mentorId, group)
        }
        whenNotFound={whenNotFound}
      />
      {detail && (
        <StudentDetailDialog
          detail={detail}
          openedFrom="group_page"
          headTagsOf={(studentId) => (
            <StudentSanctionBadge account={account} studentId={studentId} />
          )}
          closeAddress={groupAddress(groupId, memberPage)}
          groupAddressOf={(group) => openGroupAddress(account, group)}
          mentorAddressOf={(mentorId, group) =>
            openMentorAddress(account, mentorId, group)
          }
          morePanelsOf={(studentId) => (
            <>
              <StudentAchievementPanel
                account={account}
                studentId={studentId}
              />
              <StudentGradePanel account={account} studentId={studentId} />
              <StudentSikuPanel
                account={account}
                studentId={studentId}
                base={baseScoreNow()}
              />
              <StudentPenaltiesPanel account={account} studentId={studentId} />
              <ScoreHistoryPanel account={account} studentId={studentId} />
              <StudentCoachingPanel account={account} studentId={studentId} />
              <StudentFitnessPanel account={account} studentId={studentId} />
              <StudentMentalPanel account={account} studentId={studentId} />
              <StudentNotesPanel
                account={account}
                visible={notesVisible}
                studentId={studentId}
              />
            </>
          )}
        />
      )}
    </>
  );
}

export default async function MentorGroupsPage(
  props: PageProps<"/pengasuh/kelompok">,
) {
  const opened = await openPage("pengasuh", "kelompok");
  const { account } = opened;
  const limit = groupRowsFor(account);
  if (limit === null) forbidden();
  const params = readGroupListParams(await props.searchParams);
  const list = (
    <GroupListScreen
      tabs={{ pagePath: "pengasuh", tabs: opened.tabs, open: "kelompok" }}
      limit={limit}
      evaluationLimit={evaluationRowsFor(account)}
      mentorLimit={mentorRowsFor(account)}
      params={params}
    />
  );
  if (params.groupId === null) return list;
  return (
    <GroupPage
      account={account}
      limit={limit}
      groupId={params.groupId}
      memberPage={params.memberPage}
      detailId={params.detailId}
      whenNotFound={
        <>
          {list}
          <NotFoundDialog
            thing="group"
            returnPlace="daftar kelompok"
            closeAddress={groupListAddress(params.filters, params.page)}
          />
        </>
      }
    />
  );
}
