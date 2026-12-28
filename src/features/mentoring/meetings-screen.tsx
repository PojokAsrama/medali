import type { AcademicPeriod } from "@/academic-periods/academic-period";
import { periodTitle } from "@/academic-periods/period-labels";
import { readRunningPeriod } from "@/academic-periods/stored-periods";
import type { RowLimit } from "@/auth/access";
import { database } from "@/db/database";
import { MEETINGS_PER_PERIOD } from "@/mentoring/meeting-ids";
import {
  membersWithMeeting,
  readOldGroupLines,
} from "@/mentoring/meeting-owner";
import { shownDay } from "@/ui/day";
import type { TabLinksProps } from "@/ui/tab-links";
import {
  type AttendanceGroup,
  groupToShow,
  listAttendanceGroups,
  mayFillInFor,
} from "./attendance-groups";
import { AttendancePanel } from "./attendance-panel";
import { AttendanceView } from "./attendance-view";
import {
  type GroupMember,
  listActiveMembers,
  listOldMembers,
  readMarks,
  readMeetings,
} from "./group-meetings";
import { GroupPicker } from "./group-picker";
import { type GroupChoice, groupChoiceOf } from "./group-search";
import { MeetingCards } from "./meeting-cards";
import { MeetingNumbers } from "./meeting-numbers";
import {
  MEETINGS_ADDRESS,
  type MeetingsParams,
  meetingsAddress,
} from "./meetings-address";
import {
  type CarriedList,
  type KeptList,
  keptListOf,
  meetingsOverview,
} from "./meetings-overview";
import styles from "./mentoring.module.css";
import { MentoringHead } from "./mentoring-head";
import {
  listOldAttendanceGroups,
  type OldAttendanceGroup,
  type OldGroupTerms,
} from "./old-attendance-groups";
import { mentorsWaitedFor, readOthersLists } from "./others-lists";

/** The numbers and the cards of one group in the running period. */
async function GroupMeetings({
  group,
  old,
  period,
  mayFillIn,
  openNumber,
}: {
  group: GroupChoice;
  /** What the group still takes as a "Kelompok lama", or null for none. */
  old: OldGroupTerms | null;
  period: AcademicPeriod;
  /** Whether the account may fill in the lists of this group. */
  mayFillIn: boolean;
  /** The meeting whose attendance list is open, or null for none. */
  openNumber: number | null;
}) {
  const db = database();
  const [members, meetings] = await Promise.all([
    old === null
      ? listActiveMembers(db, group.id)
      : listOldMembers(db, group.id),
    readMeetings(db, group.id, period.id),
  ]);
  const memberIds = members.map((member) => member.id);
  const [marks, lines] = await Promise.all([
    readMarks(
      db,
      meetings.map((meeting) => meeting.id),
    ),
    readOldGroupLines(db, memberIds, period.id),
  ]);
  const others = await readOthersLists(
    db,
    group.id,
    period.id,
    lines,
    memberIds,
  );
  // What came after the last meeting of a Kelompok lama is not its own.
  const lastNumber = old?.lastMeeting ?? MEETINGS_PER_PERIOD;
  const carried = others.carried.filter(
    (mark) => mark.meeting.number <= lastNumber,
  );
  const overview = meetingsOverview(memberIds, meetings, marks, carried);
  const shown = { id: group.id, isOld: old !== null };
  const cards = overview.cards.map((card) => {
    const own = membersWithMeeting(members, lines, shown, card.number);
    const isPassedOn = old !== null && card.number > old.lastMeeting;
    // A group without members keeps its cards open, as before.
    const isOthers = members.length > 0 && own.length === 0;
    const isPartlyOthers = own.length > 0 && own.length < members.length;
    const waitingFor = mentorsWaitedFor(
      others.unfilled.filter((line) => line.groupId !== group.id),
      card.number,
    );
    const whose = { isPassedOn, isOthers, isPartlyOthers };
    return { ...card, own, ...whose, waitingFor };
  });
  const open = cards.find((card) => card.number === openNumber);
  return (
    <>
      {old !== null && <OldGroupNote old={old} />}
      <MeetingNumbers
        held={overview.held}
        periodTitle={periodTitle(period)}
        members={members.length}
        groupCode={group.code}
        average={overview.average}
        mentor={group.mentor}
      />
      <MeetingCards cards={cards} groupId={group.id} mayFillIn={mayFillIn} />
      {open && !open.isPassedOn && (
        <OpenList
          groupId={group.id}
          period={period}
          old={old}
          number={open.number}
          members={open.own}
          kept={keptListOf(open.number, meetings, marks)}
          carried={open.carried ?? []}
          allMembers={members}
          mayFillIn={mayFillIn && !open.isOthers}
        />
      )}
    </>
  );
}

/**
 * The attendance list the address opens: the form for an account that
 * may fill in for the group, and the saved list to read for any other.
 * An account that only reads is shown nothing of a meeting without a list.
 */
function OpenList({
  groupId,
  period,
  old,
  number,
  members,
  kept,
  carried,
  allMembers,
  mayFillIn,
}: {
  groupId: string;
  period: AcademicPeriod;
  old: OldGroupTerms | null;
  number: number;
  /** The members who have the meeting with this group. */
  members: GroupMember[];
  kept: KeptList | null;
  /** The lists of other mentors for the meeting. */
  carried: CarriedList[];
  /** Every member, to name those on the lists of others. */
  allMembers: GroupMember[];
  mayFillIn: boolean;
}) {
  const closeAddress = meetingsAddress(groupId);
  const hasOwnList = mayFillIn || kept !== null;
  return (
    <>
      {mayFillIn && (
        <AttendancePanel
          groupId={groupId}
          period={period}
          old={old}
          number={number}
          members={members}
          kept={kept}
        />
      )}
      {!mayFillIn && kept !== null && (
        <AttendanceView
          number={number}
          members={members}
          kept={kept}
          closeAddress={closeAddress}
        />
      )}
      {carried.map((list, place) => (
        <AttendanceView
          key={list.meeting.id}
          number={number}
          members={allMembers.filter((member) => member.id in list.marks)}
          kept={list}
          closeAddress={closeAddress}
          filledBy={list.mentor}
          isLinked={!hasOwnList && place === 0}
        />
      ))}
    </>
  );
}

/** Says that the group was formed anew, and what its mentor still fills in. */
function OldGroupNote({ old }: { old: OldGroupTerms }) {
  const { lastMeeting, regroupedOn } = old;
  const still =
    lastMeeting === 0
      ? "Semua pertemuannya dilanjutkan oleh pengasuh baru."
      : `Anda masih mengisi dan memperbaiki daftar hadir sampai Pertemuan ${lastMeeting}, selama semester ini berjalan. Pertemuan sesudahnya dilanjutkan oleh pengasuh baru.`;
  return (
    <p className={styles.quiet}>
      <b className={styles.chosen}>Kelompok lama</b> · dirombak pada{" "}
      {shownDay(regroupedOn)}. {still}
    </p>
  );
}

/** What the tab shows under its head, for the groups an account may read. */
function Groups({
  groups,
  period,
  fillLimit,
  params,
}: {
  groups: (AttendanceGroup & Partial<Pick<OldAttendanceGroup, "old">>)[];
  period: AcademicPeriod | null;
  /** The groups the account may fill in for, or null for one that only reads. */
  fillLimit: RowLimit | null;
  params: MeetingsParams;
}) {
  const [first] = groups;
  if (first === undefined) {
    return (
      <p className={styles.quiet}>
        {fillLimit !== null
          ? "Anda belum memegang kelompok pengasuhan."
          : "Belum ada kelompok pengasuhan yang dapat Anda lihat."}
      </p>
    );
  }
  if (period === null) {
    return (
      <p className={styles.quiet}>
        Belum ada periode akademik yang berjalan, sehingga daftar hadir
        pertemuan belum dapat diisi. Periode akademik diatur oleh Kepala Unit di
        Pengaturan.
      </p>
    );
  }
  const shown = groupToShow(groups, params.groupId) ?? first;
  const chosen = groupChoiceOf(shown);
  return (
    <>
      {groups.length > 1 && (
        <GroupPicker
          key={chosen.id}
          tabAddress={MEETINGS_ADDRESS}
          groups={groups.map(groupChoiceOf)}
          chosen={chosen}
        />
      )}
      <GroupMeetings
        group={chosen}
        old={shown.old ?? null}
        period={period}
        mayFillIn={mayFillInFor(fillLimit, shown.mentor?.id ?? null)}
        openNumber={params.number}
      />
    </>
  );
}

/** The tab "Pertemuan dan daftar hadir". */
export async function MeetingsScreen({
  tabs,
  limit,
  fillLimit,
  params,
}: {
  tabs: TabLinksProps;
  /** The groups whose meetings the account that opened the tab may read. */
  limit: RowLimit;
  /**
   * The groups the account may fill in for, or null for an account that
   * only reads.
   */
  fillLimit: RowLimit | null;
  params: MeetingsParams;
}) {
  const db = database();
  const [inForce, period] = await Promise.all([
    listAttendanceGroups(db, limit),
    readRunningPeriod(db),
  ]);
  const old =
    period === null
      ? []
      : await listOldAttendanceGroups(db, fillLimit, period.id);
  return (
    <>
      <MentoringHead
        tabs={tabs}
        lede={
          <>
            Pertemuan pengasuhan dilaksanakan {MEETINGS_PER_PERIOD} kali setiap
            semester. Pengasuh mengisi daftar hadir anak asuh di setiap
            pertemuan; kehadiran ini ikut dihitung dalam komponen kehadiran
            kegiatan pada nilai karakter.
          </>
        }
        readsOnly={fillLimit === null}
      />
      <div className={styles.meetings}>
        <Groups
          groups={[...inForce, ...old]}
          period={period}
          fillLimit={fillLimit}
          params={params}
        />
      </div>
    </>
  );
}
