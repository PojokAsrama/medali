"use client";

import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import { sendForm } from "@/ui/send-form";
import { useSaveState } from "@/ui/use-save-state";
import styles from "./activities.module.css";
import { hoursWords } from "./activity-words";
import { NOT_COUNTED_YET, type Participant } from "./count-view";
import { saveFloorAttendanceAction } from "./floor-attendance-actions";
import type { FloorFormState } from "./floor-attendance-form-state";
import { FLOOR_NOT_STARTED_WORDS } from "./floor-attendance-messages";
import {
  type FloorPanelView,
  floorStatusWords,
  floorTitle,
} from "./floor-attendance-view";

function roomWords(resident: Participant): string {
  return `Kamar ${resident.room ?? "-"}`;
}

/** One resident: name, NIM, room and "Hadir". */
function ResidentRow({
  resident,
  isPresent,
}: {
  resident: Participant;
  isPresent: boolean;
}) {
  return (
    <li className={styles.countRow}>
      <span className={styles.countWho}>
        <b>{resident.name}</b>
        <span className={shared.detail}>
          {resident.nim} · {roomWords(resident)}
        </span>
      </span>
      <label className={styles.countAbsent}>
        <input
          type="checkbox"
          name="present"
          value={resident.id}
          defaultChecked={isPresent}
          aria-label={`Hadir ${resident.name}`}
        />
        Hadir
      </label>
    </li>
  );
}

/**
 * The form of a floor once the activity has started: a row for each
 * resident, those kept Hadir ticked, and "Simpan". The form sends which
 * save of the floor it was opened on, so a save made in between is not
 * written over.
 */
function FloorForm({
  view,
}: {
  view: Extract<FloorPanelView, { kind: "open" }>;
}) {
  const { activity, floor, residents, kept } = view;
  const present = new Set(view.presentIds);
  const [state, save, pending] = useSaveState<FloorFormState, FormData>(
    saveFloorAttendanceAction,
    { error: null, done: null, version: kept?.version ?? NOT_COUNTED_YET },
  );
  return (
    <form
      className={styles.countForm}
      onSubmit={(event) => sendForm(event, save)}
    >
      <input type="hidden" name="activityId" value={activity.id} />
      <input type="hidden" name="day" value={activity.startsOn} />
      <input type="hidden" name="dorm" value={floor.dorm} />
      <input type="hidden" name="floor" value={floor.floor} />
      <input type="hidden" name="version" value={state.version} />
      <p className={kept ? styles.note : styles.warnNote}>
        {floorStatusWords(kept)}
      </p>
      {residents.length === 0 ? (
        <p className={shared.empty}>Belum ada penghuni di lantai ini.</p>
      ) : (
        <ul className={styles.countList}>
          {residents.map((resident) => (
            <ResidentRow
              key={resident.id}
              resident={resident}
              isPresent={present.has(resident.id)}
            />
          ))}
        </ul>
      )}
      <div className={shared.actions}>
        <button type="submit" className={shared.button} disabled={pending}>
          Simpan
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/**
 * "Presensi lantai (n)" of one of today's activities, for the commander
 * of floor n: the form once the activity has started, and before that
 * the line that says it opens then.
 */
export function FloorAttendancePanel({ view }: { view: FloorPanelView }) {
  const { activity } = view;
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>{floorTitle(view.floor)}</h2>
      <p className={styles.quietLine}>
        <b>{activity.name}</b> ·{" "}
        {hoursWords(activity.startTime, activity.endTime)}
      </p>
      {view.kind === "not_started" ? (
        <p className={styles.warnNote}>{FLOOR_NOT_STARTED_WORDS}</p>
      ) : (
        <FloorForm view={view} />
      )}
    </section>
  );
}
