import Link from "next/link";
import { DORM_SHORT_NAMES } from "@/dorms/dorms";
import {
  COMMANDER_FLOORS,
  type CommandedFloor,
  type CommanderDorm,
} from "@/dorms/floor-commanders";
import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import { type ActivitiesParams, activitiesAddress } from "./activities-address";
import { hoursOn } from "./activity-days";
import {
  type ActivityRow,
  isFilledByCommanders,
  isFilledByKerohanian,
  isFilledByKonsumsi,
} from "./activity-row";
import { SHOWN_DORMS } from "./commander-words";
import { CountForm } from "./count-form";
import {
  BY_FLOOR_COMMANDERS_WORDS,
  BY_KEROHANIAN_WORDS,
  BY_KONSUMSI_WORDS,
  NOT_STARTED_WORDS,
} from "./count-messages";
import type { CountPanelView } from "./count-view";
import { FloorPart } from "./floor-attendance-form";
import { floorPlaceWords } from "./floor-attendance-view";
import { floorRecapAction } from "./floor-report-actions";
import { ReportButton } from "./floor-report-button";

/** One chip for each activity of the day, the one counted marked. */
function ActivityChips({
  activities,
  chosenId,
  params,
  today,
}: {
  activities: ActivityRow[];
  chosenId: string;
  params: ActivitiesParams;
  today: string;
}) {
  return (
    <nav aria-label="Kegiatan yang dihitung">
      <ul className={styles.chips}>
        {activities.map((activity) => (
          <li key={activity.id}>
            <Link
              href={activitiesAddress(
                { ...params, view: "harian", counted: activity.id },
                today,
              )}
              className={styles.choice}
              aria-current={activity.id === chosenId ? "true" : undefined}
              scroll={false}
            >
              {hoursOn(activity, params.day).startTime} · {activity.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * A chip for each floor with floor commanders of the dorms given, by
 * dorm, the one picked marked, for staff who may fill any floor.
 */
function FloorChips({
  activityId,
  dorms,
  picked,
  params,
  today,
}: {
  activityId: string;
  dorms: readonly CommanderDorm[];
  picked: CommandedFloor | null;
  params: ActivitiesParams;
  today: string;
}) {
  return (
    <>
      {SHOWN_DORMS.filter((dorm) => dorms.includes(dorm)).map((dorm) => (
        <nav key={dorm} aria-label={`Lantai ${DORM_SHORT_NAMES[dorm]}`}>
          <p className={styles.quietLine}>{DORM_SHORT_NAMES[dorm]}</p>
          <ul className={styles.chips}>
            {COMMANDER_FLOORS.map((floor) => (
              <li key={floor}>
                <Link
                  href={activitiesAddress(
                    {
                      ...params,
                      view: "harian",
                      counted: activityId,
                      floor: { dorm, floor },
                    },
                    today,
                  )}
                  className={styles.choice}
                  aria-current={
                    picked?.dorm === dorm && picked.floor === floor
                      ? "true"
                      : undefined
                  }
                  scroll={false}
                >
                  Lantai {floor}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </>
  );
}

/** Who fills the attendance of an activity filled by floor. */
function fillerWords(activity: ActivityRow): string {
  if (isFilledByKerohanian(activity)) return BY_KEROHANIAN_WORDS;
  if (isFilledByKonsumsi(activity)) return BY_KONSUMSI_WORDS;
  return BY_FLOOR_COMMANDERS_WORDS;
}

/** What one who may fill floors is told above them. */
function floorsNote(activity: ActivityRow): string {
  const filler = fillerWords(activity);
  if (!isFilledByCommanders(activity)) {
    return `${filler}. Pilih asrama dan lantai.`;
  }
  return `${filler}. Anda juga dapat mengisinya: pilih asrama dan lantai.`;
}

/** For those who may fill floors: the floors to pick from, and the one picked. */
function FloorsPart({
  view,
  params,
  today,
}: {
  view: Extract<CountPanelView, { kind: "floors" }>;
  params: ActivitiesParams;
  today: string;
}) {
  const { activity, dorms, floor, mayReport, mayRecap } = view;
  return (
    <>
      <p className={styles.note}>{floorsNote(activity)}</p>
      {mayRecap && (
        <ReportButton
          // Made anew for each activity, so no text of another stays.
          key={activity.id}
          words="Laporan akumulasi"
          heading="Laporan akumulasi"
          make={() => floorRecapAction(activity.id)}
        />
      )}
      <FloorChips
        activityId={activity.id}
        dorms={dorms}
        picked={floor?.floor ?? null}
        params={params}
        today={today}
      />
      {floor !== null && (
        <>
          <h3 className={shared.sectionHeading}>
            {floorPlaceWords(floor.floor)}
          </h3>
          <FloorPart
            // Made anew for each floor, so its boxes hold that floor's save.
            key={`${activity.id} ${floor.floor.dorm} ${floor.floor.floor}`}
            view={floor}
            byStaff
            mayReport={mayReport}
          />
        </>
      )}
    </>
  );
}

/**
 * "Penghitungan kehadiran" under Jadwal harian, for an account that may
 * count: a chip for each activity of the day, and the count of the one
 * chosen once it has started.
 */
export function CountPanel({
  activities,
  view,
  params,
  today,
  ownStudentId,
  onUnsaved,
}: {
  activities: ActivityRow[];
  view: CountPanelView;
  params: ActivitiesParams;
  today: string;
  /** The student the account belongs to, whose own row it does not mark. */
  ownStudentId: string | null;
  onUnsaved: (isUnsaved: boolean) => void;
}) {
  const { activity } = view;
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Penghitungan kehadiran</h2>
      <p className={styles.quietLine}>
        Badan Asrama Mahasiswa menghitung kehadiran di tempat kegiatan, menandai
        yang tidak hadir, lalu mengumumkannya setelah kegiatan.
      </p>
      <ActivityChips
        activities={activities}
        chosenId={activity.id}
        params={params}
        today={today}
      />
      {view.kind === "floors" && (
        <FloorsPart view={view} params={params} today={today} />
      )}
      {view.kind === "by_commanders" && (
        <p className={styles.note}>{fillerWords(activity)}.</p>
      )}
      {view.kind === "not_started" && (
        <p className={styles.warnNote}>{NOT_STARTED_WORDS}</p>
      )}
      {view.kind === "open" && (
        <CountForm
          // Made anew for each activity and day, so its rows hold their count.
          key={`${activity.id} ${params.day}`}
          activity={activity}
          day={params.day}
          participants={view.participants}
          kept={view.kept}
          onLeave={view.onLeave}
          ownStudentId={ownStudentId}
          onUnsaved={onUnsaved}
        />
      )}
    </section>
  );
}
