import Link from "next/link";
import { monthOfDay } from "@/academic-periods/month-grid";
import { roomWords } from "@/health-notes/health-words";
import shared from "@/ui/data-screen.module.css";
import { DAY } from "@/ui/day";
import { NumberCard, NumberCards } from "@/ui/number-cards";
import { TaskPanel, TaskStudent, TaskTable } from "./counselling-task-part";
import type {
  ScheduleTask,
  ScheduleTasks,
  TaskPart,
} from "./counselling-tasks-view";
import { markAddress, SCHEDULES_PLACE } from "./month-calendar-address";
import { studentPickAddress } from "./pick-address";
import { referralAddress } from "./referral-address";
import type { ReferralList, ReferralRow } from "./referral-view";
import { scheduleListAddress } from "./schedule-address";
import { KindBadge, ScheduleBadge } from "./schedule-card-parts";
import { NO_TIME_YET, timeWords } from "./schedule-words";

const TO_SCHEDULE = "Pengajuan perlu dijadwalkan";
const TO_CLOSE = "Sesi perlu diselesaikan";
const REFERRALS = "Rujukan asrama belum ditindaklanjuti";
const UPCOMING = "Sesi saya 7 hari ke depan";

const ALL_TO_SCHEDULE = {
  href: `${scheduleListAddress("needs_action")}#${SCHEDULES_PLACE}`,
  words: "Lihat semua pengajuan",
};

const ALL_SCHEDULED = {
  href: `${scheduleListAddress("scheduled")}#${SCHEDULES_PLACE}`,
  words: "Lihat semua sesi terjadwal",
};

function ScheduleTaskRow({ task }: { task: ScheduleTask }) {
  const { day, hour } = task;
  const month = day === null ? null : monthOfDay(day);
  return (
    <tr>
      <TaskStudent name={task.name} nim={task.nim} />
      <td data-title="Jenis">
        <KindBadge kind={task.kind} />
      </td>
      <td data-title="Status">
        <ScheduleBadge status={task.status} />
      </td>
      <td data-title="Waktu">
        {day === null || hour === null ? (
          <span className={shared.emptyCell}>{NO_TIME_YET}</span>
        ) : (
          timeWords(day, hour)
        )}
      </td>
      <td className={shared.rowActions}>
        <Link href={markAddress(month, task.id)} className={shared.quiet}>
          Buka
        </Link>
      </td>
    </tr>
  );
}

function ScheduleTaskPanel({
  title,
  part,
  empty,
  all,
}: {
  title: string;
  part: TaskPart<ScheduleTask>;
  empty: string;
  all: { href: string; words: string };
}) {
  return (
    <TaskPanel title={title} matching={part.matching} empty={empty} all={all}>
      <TaskTable
        columns={["Mahasiswa", "Jenis", "Status", "Waktu"]}
        action="Buka"
      >
        {part.rows.map((task) => (
          <ScheduleTaskRow key={task.id} task={task} />
        ))}
      </TaskTable>
    </TaskPanel>
  );
}

function ReferralTaskRow({ row }: { row: ReferralRow }) {
  return (
    <tr>
      <TaskStudent name={row.name} nim={row.nim} />
      <td data-title="Kamar">{roomWords(row.dorm, row.room)}</td>
      <td data-title="Ditandai">{DAY.format(row.markedAt)}</td>
      <td className={shared.rowActions}>
        <Link href={studentPickAddress(row.studentId)} className={shared.quiet}>
          Tindak lanjuti
        </Link>
      </td>
    </tr>
  );
}

function ReferralTaskPanel({ list }: { list: ReferralList }) {
  return (
    <TaskPanel
      title={REFERRALS}
      matching={list.matching}
      empty="Tidak ada rujukan asrama yang belum ditindaklanjuti."
      all={{ href: referralAddress(1), words: "Lihat semua rujukan" }}
    >
      <TaskTable
        columns={["Mahasiswa", "Kamar", "Ditandai"]}
        action="Tindak lanjuti"
      >
        {list.rows.map((row) => (
          <ReferralTaskRow key={row.studentId} row={row} />
        ))}
      </TaskTable>
    </TaskPanel>
  );
}

/**
 * What "Tugas Saya" shows: a number for each part, then the parts, those
 * that wait first and the reminder of coming sessions last. "Buka" opens
 * the request alone on the tab "Kalender"; "Tindak lanjuti" opens "Daftar
 * Mahasiswa" with the student picked.
 */
export function CounsellingTasksPanels({
  schedules,
  referrals,
}: {
  schedules: ScheduleTasks;
  referrals: ReferralList;
}) {
  const { toSchedule, toClose, upcoming } = schedules;
  return (
    <>
      <NumberCards>
        <NumberCard label={TO_SCHEDULE} amount={toSchedule.matching} />
        <NumberCard label={TO_CLOSE} amount={toClose.matching} />
        <NumberCard label={REFERRALS} amount={referrals.matching} />
        <NumberCard label={UPCOMING} amount={upcoming.matching} />
      </NumberCards>
      <ScheduleTaskPanel
        title={TO_SCHEDULE}
        part={toSchedule}
        empty="Tidak ada pengajuan yang perlu dijadwalkan."
        all={ALL_TO_SCHEDULE}
      />
      <ScheduleTaskPanel
        title={TO_CLOSE}
        part={toClose}
        empty="Tidak ada sesi yang perlu diselesaikan."
        all={ALL_SCHEDULED}
      />
      <ReferralTaskPanel list={referrals} />
      <ScheduleTaskPanel
        title={UPCOMING}
        part={upcoming}
        empty="Tidak ada sesi Anda dalam 7 hari ke depan."
        all={ALL_SCHEDULED}
      />
    </>
  );
}
