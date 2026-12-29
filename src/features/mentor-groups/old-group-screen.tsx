import type { SQL } from "drizzle-orm";
import Link from "next/link";
import { forbidden } from "next/navigation";
import type { ReactNode } from "react";
import { readRunningPeriod } from "@/academic-periods/stored-periods";
import type { RowLimit } from "@/auth/access";
import { database } from "@/db/database";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { groupName } from "@/ui/group-code";
import { ListPager } from "@/ui/list-pager";
import { PAGE_SIZE } from "@/ui/list-pages";
import { mentorLabel } from "@/ui/mentor-label";
import { PageHead } from "@/ui/page-head";
import {
  groupAddress,
  groupListAddress,
  NO_FILTERS,
} from "./group-list-address";
import { programAndStage } from "./group-list-table";
import { GroupMembersTable } from "./group-members-table";
import { readMemberScores } from "./member-scores";
import styles from "./mentor-groups.module.css";
import { currentMentor } from "./mentor-history";
import { OldGroupMeetings } from "./old-group-meetings";
import { type OldGroupDetail, readOldGroup } from "./old-group-page";
import type { MentorAddressOf } from "./open-mentor-address";

/** Who looked after a "Kelompok lama" when it was formed anew. */
function OldMentor({
  group,
  mentorAddressOf,
}: {
  group: OldGroupDetail;
  mentorAddressOf: MentorAddressOf;
}) {
  const mentor = currentMentor(group.mentors);
  if (mentor === null) {
    return <p className={styles.quiet}>Kelompok ini tidak punya pengasuh.</p>;
  }
  const address = mentorAddressOf(mentor.mentorId, group);
  const name = mentorLabel(mentor);
  return (
    <p>
      <b className={styles.mentor}>
        {address === null ? (
          name
        ) : (
          <Link href={address} className={shared.link}>
            {name}
          </Link>
        )}
      </b>
      <small className={shared.detail}>
        mengasuh kelompok ini sejak {shownDay(mentor.startsOn)}
      </small>
    </p>
  );
}

/**
 * The page of one "Kelompok lama", to read only: who formed it anew and
 * when, its mentor, its meetings and the members it held then. An address
 * that names none gets `whenNotFound`, and one outside the account's rows
 * is refused aloud.
 */
export async function OldGroupScreen({
  limit,
  groupId,
  memberPage,
  detailVisible,
  memberAddressOf,
  mentorAddressOf,
  whenNotFound,
}: {
  /** Which rows the account that opened the page may see. */
  limit: RowLimit;
  groupId: string;
  memberPage: number;
  /** The students whose detail the account may open, or null for none. */
  detailVisible: SQL | null;
  memberAddressOf: ((studentId: string) => string) | null;
  mentorAddressOf: MentorAddressOf;
  /** What shows instead when the address names no group. */
  whenNotFound: ReactNode;
}) {
  const db = database();
  const [answer, period] = await Promise.all([
    readOldGroup(db, limit, groupId, detailVisible, memberPage),
    readRunningPeriod(db),
  ]);
  if (answer.kind === "not_found") return whenNotFound;
  if (answer.kind === "refused") forbidden();
  const { group } = answer;
  const { round, day, reason, by } = group.regrouping;
  const scores = await readMemberScores(
    db,
    group.members.map((member) => member.id),
  );
  return (
    <>
      <p className={styles.back}>
        <Link
          href={groupListAddress({ ...NO_FILTERS, isOld: true })}
          className={shared.link}
        >
          Semua kelompok lama
        </Link>
      </p>
      <PageHead title={groupName(group)}>
        <span className={shared.badge}>Kelompok lama</span>{" "}
        {programAndStage(group)}. Dirombak pada {shownDay(day)} oleh {by},
        Perombakan ke-{round}. Alasan: {reason}
      </PageHead>
      <section className={shared.panel}>
        <h2 className={shared.heading}>Pengasuh saat kelompok ini dirombak</h2>
        <OldMentor group={group} mentorAddressOf={mentorAddressOf} />
      </section>
      <section className={shared.panel}>
        <h2 className={shared.heading}>Pertemuan</h2>
        <OldGroupMeetings meetings={group.meetings} />
      </section>
      <section className={shared.panel}>
        <h2 className={shared.heading}>Anggota saat kelompok ini dirombak</h2>
        {group.memberCounts.listed === 0 ? (
          <p className={shared.empty}>Tidak ada anggota yang tersimpan.</p>
        ) : (
          <GroupMembersTable
            members={group.members}
            period={period}
            scores={scores}
            detailAddressOf={memberAddressOf}
          />
        )}
        {group.memberCounts.listed > PAGE_SIZE && (
          <ListPager
            page={group.memberPage}
            matching={group.memberCounts.listed}
            noun="anggota"
            keepsPlace
            addressOf={(page) => groupAddress(group.id, page)}
          />
        )}
      </section>
    </>
  );
}
