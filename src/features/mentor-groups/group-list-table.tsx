import Link from "next/link";
import { stageName } from "@/academic-periods/stages";
import { shownRerata } from "@/character-scores/shown-rerata";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { groupName } from "@/ui/group-code";
import { PressableRow } from "@/ui/pressable-row";
import pressable from "@/ui/pressable-row.module.css";
import { EvaluationBadge } from "./evaluation-badge";
import type { ListedGroup } from "./group-list";
import { groupAddress } from "./group-list-address";
import type { LastEvaluations } from "./last-evaluations";
import type { Reratas } from "./medali-averages";
import { type MeetingsHeld, shownMeetingRecap } from "./meeting-recap";
import { historyWords, NO_MENTOR } from "./mentor-history";

const BETWEEN = " · ";

/** The program studi, the Tahapan, and the jalur when it is alih program. */
export function programAndStage(
  group: Pick<ListedGroup, "studyProgram" | "stage" | "entryPath">,
): string {
  const stage = `tahap ${stageName(group.stage).toLowerCase()}`;
  const words = [group.studyProgram, stage];
  if (group.entryPath === "transfer") words.push("alih program");
  return words.join(BETWEEN);
}

function GroupRow({
  group,
  meetingsHeld,
  lastEvaluations,
  rerata,
}: {
  group: ListedGroup;
  meetingsHeld: MeetingsHeld | null;
  lastEvaluations: LastEvaluations | null;
  rerata: number | null;
}) {
  const address = groupAddress(group.id);
  return (
    <PressableRow address={address} opens="page">
      <td data-title="Kelompok">
        <Link href={address} className={pressable.open}>
          <b>{groupName(group)}</b>
        </Link>
        <small className={shared.detail}>{programAndStage(group)}</small>
        {group.regroupedOn && (
          <small className={shared.detail}>
            <span className={shared.badge}>Kelompok lama</span> dirombak{" "}
            {shownDay(group.regroupedOn)}
          </small>
        )}
      </td>
      <td data-title="Pengasuh">
        <b>{group.mentorName ?? NO_MENTOR}</b>
        {group.mentorSince && (
          <small className={shared.detail}>
            sejak {shownDay(group.mentorSince)}
          </small>
        )}
      </td>
      <td data-title="Anggota">{group.members.toLocaleString("id-ID")}</td>
      <td data-title="Rekap kehadiran">
        {shownMeetingRecap(meetingsHeld, group.id)}
      </td>
      <td data-title="Rerata MEDALI">{shownRerata(rerata)}</td>
      {lastEvaluations !== null && (
        <td data-title="Evaluasi terakhir">
          <EvaluationBadge average={lastEvaluations.get(group.id) ?? null} />
        </td>
      )}
      <td data-title="Riwayat">
        {historyWords(group.mentorLines, group.mentorName !== null)}
      </td>
    </PressableRow>
  );
}

export function GroupListTable({
  groups,
  meetingsHeld,
  lastEvaluations,
  reratas,
}: {
  groups: ListedGroup[];
  /** The meetings held of the groups shown, or null while no period runs. */
  meetingsHeld: MeetingsHeld | null;
  /**
   * "Evaluasi terakhir" of the groups shown, or null for an account that
   * may not see evaluations: it gets no such column.
   */
  lastEvaluations: LastEvaluations | null;
  /** "Rerata MEDALI" of the groups shown that have an assessed member. */
  reratas: Reratas;
}) {
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked}`}>
        <thead>
          <tr>
            <th>Kelompok</th>
            <th>Pengasuh</th>
            <th>Anggota</th>
            <th>Rekap kehadiran</th>
            <th>Rerata MEDALI</th>
            {lastEvaluations !== null && <th>Evaluasi terakhir</th>}
            <th>Riwayat</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <GroupRow
              key={group.id}
              group={group}
              meetingsHeld={meetingsHeld}
              lastEvaluations={lastEvaluations}
              rerata={reratas.get(group.id) ?? null}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
