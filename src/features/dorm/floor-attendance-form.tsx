"use client";

import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import { sendForm } from "@/ui/send-form";
import { useSaveState } from "@/ui/use-save-state";
import styles from "./activities.module.css";
import { hoursWords } from "./activity-words";
import { NOT_COUNTED_YET, type Participant } from "./count-view";
import {
  saveAnyFloorAttendanceAction,
  saveFloorAttendanceAction,
} from "./floor-attendance-actions";
import type { FloorFormState } from "./floor-attendance-form-state";
import {
  FLOOR_NOT_STARTED_WORDS,
  NOT_ITS_DAY,
} from "./floor-attendance-messages";
import {
  type FloorPanelView,
  type FloorRoom,
  floorRooms,
  floorStatusWords,
  floorTitle,
  presentWords,
  roomButtonWords,
  withRoomTicked,
} from "./floor-attendance-view";

type Tick = (id: string, isPresent: boolean) => void;
type TickRoom = (residents: Participant[]) => void;

/** One resident: name, NIM and "Hadir". */
function ResidentRow({
  resident,
  isPresent,
  onTick,
}: {
  resident: Participant;
  isPresent: boolean;
  onTick: Tick;
}) {
  return (
    <li className={styles.roomRow}>
      <span className={styles.countWho}>
        <b>{resident.name}</b>
        <span className={shared.detail}>{resident.nim}</span>
      </span>
      <label className={styles.countAbsent}>
        <input
          type="checkbox"
          name="present"
          value={resident.id}
          checked={isPresent}
          onChange={(event) => onTick(resident.id, event.target.checked)}
          aria-label={`Hadir ${resident.name}`}
        />
        Hadir
      </label>
    </li>
  );
}

/** One room: "Kamar (nomor)" with its count, and its residents. */
function RoomBox({
  room,
  present,
  onTick,
  onRoom,
}: {
  room: FloorRoom;
  present: ReadonlySet<string>;
  onTick: Tick;
  onRoom: TickRoom;
}) {
  const buttonWords = roomButtonWords(room.residents, present);
  return (
    <li className={styles.roomBox}>
      <div className={styles.roomHead}>
        <h3 className={styles.roomName}>Kamar {room.room}</h3>
        <span className={shared.detail}>
          {presentWords(room.residents, present)}
        </span>
        <button
          type="button"
          className={shared.quiet}
          onClick={() => onRoom(room.residents)}
          aria-label={`${buttonWords} Kamar ${room.room}`}
        >
          {buttonWords}
        </button>
      </div>
      <ul className={styles.countList}>
        {room.residents.map((resident) => (
          <ResidentRow
            key={resident.id}
            resident={resident}
            isPresent={present.has(resident.id)}
            onTick={onTick}
          />
        ))}
      </ul>
    </li>
  );
}

/** The floor's total and a box for each room. */
function FloorRooms({
  residents,
  present,
  onTick,
  onRoom,
}: {
  residents: Participant[];
  present: ReadonlySet<string>;
  onTick: Tick;
  onRoom: TickRoom;
}) {
  if (residents.length === 0) {
    return <p className={shared.empty}>Belum ada peserta di lantai ini.</p>;
  }
  return (
    <>
      <p className={styles.quietLine}>
        <b>Total lantai: {presentWords(residents, present)}</b>
      </p>
      <ul className={styles.roomBoxes}>
        {floorRooms(residents).map((room) => (
          <RoomBox
            key={room.room}
            room={room}
            present={present}
            onTick={onTick}
            onRoom={onRoom}
          />
        ))}
      </ul>
    </>
  );
}

/**
 * The form of a floor once the activity has started: a box for each
 * room, those kept Hadir ticked, and "Simpan". The form sends which
 * save of the floor it was opened on, so a save made in between is not
 * written over.
 */
function FloorForm({
  view,
  byStaff,
}: {
  view: Extract<FloorPanelView, { kind: "open" }>;
  byStaff: boolean;
}) {
  const { activity, floor, residents, kept } = view;
  const [present, setPresent] = useState(() => new Set(view.presentIds));
  const onTick: Tick = (id, isPresent) => {
    const next = new Set(present);
    if (isPresent) next.add(id);
    else next.delete(id);
    setPresent(next);
  };
  const onRoom: TickRoom = (inRoom) => {
    setPresent(withRoomTicked(present, inRoom));
  };
  const [state, save, pending] = useSaveState<FloorFormState, FormData>(
    byStaff ? saveAnyFloorAttendanceAction : saveFloorAttendanceAction,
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
      <FloorRooms
        residents={residents}
        present={present}
        onTick={onTick}
        onRoom={onRoom}
      />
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
 * What a floor shows: the form once the activity has started on its own
 * day, and before that, or on another day, the line that says when it
 * opens. `byStaff` is for staff who may fill any floor, who save as
 * such.
 */
export function FloorPart({
  view,
  byStaff,
}: {
  view: FloorPanelView;
  byStaff: boolean;
}) {
  if (view.kind === "not_started") {
    return <p className={styles.warnNote}>{FLOOR_NOT_STARTED_WORDS}</p>;
  }
  if (view.kind === "not_its_day") {
    return <p className={styles.warnNote}>{NOT_ITS_DAY.error}</p>;
  }
  return <FloorForm view={view} byStaff={byStaff} />;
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
      <FloorPart view={view} byStaff={false} />
    </section>
  );
}
