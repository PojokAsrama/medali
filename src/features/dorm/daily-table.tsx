import { Fragment, type ReactNode, useState } from "react";
import type { CampusMoment } from "@/academic-periods/campus-clock";
import shared from "@/ui/data-screen.module.css";
import { toneBadge } from "@/ui/tone-badge";
import styles from "./activities.module.css";
import { countParticipants, type ResidentGroup } from "./activity-audience";
import {
  FloorAttendanceBadge,
  KindBadge,
  OrganiserBadge,
  StateBadge,
} from "./activity-badges";
import { dayPartsOf } from "./activity-day-parts";
import { type Hours, hoursOn } from "./activity-days";
import { ActivityDetail } from "./activity-detail";
import { type ActivityRow, isRoutine } from "./activity-row";
import { type ActivityState, activityState } from "./activity-state";
import {
  hoursWords,
  pesertaWords,
  placeWords,
  repeatWords,
} from "./activity-words";
import type {
  AnnouncedAttendance,
  DayAttendance,
} from "./announced-attendance";
import { attendanceRate, rateWords } from "./attendance-rate";
import { CategoryLabel } from "./category-label";
import { changeOn, type DayPart, saysPlace, timeWords } from "./day-change";
import { DayParts } from "./day-parts";
import { stateLook } from "./state-look";

/** The cells of a row, and the one with its buttons, count as columns. */
const COLUMNS = 6;
/** Hadir and Kehadiran, for an account that may see the attendance. */
const ATTENDANCE_COLUMNS = 2;

/** The pattern of a repeating one, the place, and "tidak wajib". */
function kindDetail(activity: ActivityRow, hasMessage: boolean): string {
  // The lines of a schedule message give their own places.
  const parts = hasMessage ? [] : [placeWords(activity.location)];
  if (isRoutine(activity)) parts.unshift(repeatWords(activity));
  if (!activity.isRequired) parts.push("tidak wajib");
  return parts.join(" · ");
}

/**
 * Hadir and Kehadiran: the numbers of an announced count, "Belum
 * diumumkan" for an activity that is over without one, and a dash before
 * that.
 */
function AttendanceCells({
  attendance,
  state,
}: {
  attendance: AnnouncedAttendance | undefined;
  state: ActivityState;
}) {
  if (attendance) {
    const { present, absent } = attendance;
    const rate = attendanceRate(present, present + absent);
    return (
      <>
        <td data-title="Hadir">{present.toLocaleString("id-ID")}</td>
        <td data-title="Kehadiran">
          <b>{rateWords(rate)}</b>
        </td>
      </>
    );
  }
  return (
    <>
      <td data-title="Hadir">-</td>
      <td data-title="Kehadiran">
        {state === "over" ? (
          <span className={toneBadge("warning")}>Belum diumumkan</span>
        ) : (
          "-"
        )}
      </td>
    </>
  );
}

function ActivityCells({
  activity,
  hours,
  state,
  participants,
  parts,
}: {
  activity: ActivityRow;
  /** What a schedule message says about it on the day. */
  parts: DayPart[] | undefined;
  /** The hours of the day shown. */
  hours: Hours;
  state: ActivityState;
  participants: number;
}) {
  const { startTime, endTime } = hours;
  return (
    <>
      <td data-title="Waktu">
        {timeWords(hoursWords(startTime, endTime), parts)}
      </td>
      <td data-title="Kegiatan">
        <b>{activity.name}</b> <CategoryLabel category={activity.category} />{" "}
        <KindBadge isRoutine={isRoutine(activity)} />
        {activity.byFloorCommanders && (
          <>
            {" "}
            <FloorAttendanceBadge activity={activity} />
          </>
        )}
        <span className={shared.detail}>
          {kindDetail(activity, saysPlace(parts))}
        </span>
        <DayParts parts={parts} />
      </td>
      <td data-title="Penanggung jawab">
        <OrganiserBadge organiser={activity.organiser} />
        <span className={shared.detail}>{activity.organiserName}</span>
      </td>
      <td data-title="Peserta">
        {pesertaWords(activity)} ({participants.toLocaleString("id-ID")})
      </td>
      <td data-title="Status">
        <StateBadge state={state} />
      </td>
    </>
  );
}

/**
 * The activities of one day under Pagi, Siang, and Sore dan malam: a
 * table, and a card each on a phone. One that is over is dimmed and one
 * going on is marked. Each
 * has "Rincian", which opens what it holds under it, and "Tutup" closes
 * it again. `actionsOf` gives the other buttons of a row, for an account
 * that may change the activities. An account that may see the attendance
 * sees Hadir and Kehadiran of each activity too.
 */
export function DailyTable({
  activities,
  day,
  now,
  groups,
  attendance,
  actionsOf,
  eraseOf = null,
}: {
  activities: ActivityRow[];
  day: string;
  /** The moment on campus the states are told at. */
  now: CampusMoment;
  /** The residents the account may see, in groups, to count Peserta. */
  groups: ResidentGroup[];
  /** The announced counts of the day, or null for an account without the right. */
  attendance: DayAttendance | null;
  actionsOf: ((activity: ActivityRow) => ReactNode) | null;
  /** What Rincian offers to remove an activity with its history, or null. */
  eraseOf?: ((activity: ActivityRow) => ReactNode) | null;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const columns = COLUMNS + (attendance ? ATTENDANCE_COLUMNS : 0);
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked}`}>
        <thead>
          <tr>
            <th>Waktu</th>
            <th>Kegiatan</th>
            <th>Penanggung jawab</th>
            <th>Peserta</th>
            <th>Status</th>
            {attendance && (
              <>
                <th>Hadir</th>
                <th>Kehadiran</th>
              </>
            )}
            <th>
              <span className={shared.hidden}>Tindakan</span>
            </th>
          </tr>
        </thead>
        {dayPartsOf(activities, (row) => hoursOn(row, day).startTime).map(
          (part) => (
            <tbody key={part.title}>
              <tr>
                <th
                  colSpan={columns}
                  scope="rowgroup"
                  className={styles.partCell}
                >
                  <span className={styles.partName}>{part.title}</span>
                </th>
              </tr>
              {part.items.map((activity) => {
                const isOpen = openId === activity.id;
                const participants = countParticipants(groups, activity);
                const hours = hoursOn(activity, day);
                const state = activityState({ day, ...hours }, now);
                const announced = attendance?.[activity.id];
                return (
                  <Fragment key={activity.id}>
                    <tr className={stateLook(state)}>
                      <ActivityCells
                        activity={activity}
                        hours={hours}
                        state={state}
                        participants={participants}
                        parts={changeOn(activity.dayChanges, day)?.parts}
                      />
                      {attendance && (
                        <AttendanceCells attendance={announced} state={state} />
                      )}
                      <td>
                        <span className={shared.rowActions}>
                          <button
                            type="button"
                            className={shared.link}
                            aria-expanded={isOpen}
                            onClick={() =>
                              setOpenId(isOpen ? null : activity.id)
                            }
                          >
                            {isOpen ? "Tutup" : "Rincian"}
                          </button>
                          {actionsOf?.(activity)}
                        </span>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr>
                        <td colSpan={columns}>
                          <ActivityDetail
                            activity={activity}
                            participants={participants}
                            attendance={attendance ? announced : null}
                            erase={eraseOf?.(activity)}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          ),
        )}
      </table>
    </div>
  );
}
