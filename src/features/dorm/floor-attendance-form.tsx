"use client";

import { startTransition, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import { sendForm } from "@/ui/send-form";
import { useSaveState } from "@/ui/use-save-state";
import styles from "./activities.module.css";
import {
  type ActivityRow,
  isFilledByKerohanian,
  isFilledByKonsumsi,
} from "./activity-row";
import { hoursWords } from "./activity-words";
import { NOT_COUNTED_YET, type Participant } from "./count-view";
import {
  saveAnyFloorAttendanceAction,
  saveDutyAttendanceAction,
  saveFloorAttendanceAction,
  saveMealAttendanceAction,
  saveMealDutyAttendanceAction,
  saveWorshipAttendanceAction,
} from "./floor-attendance-actions";
import type { FloorFormState } from "./floor-attendance-form-state";
import {
  FLOOR_NOT_STARTED_WORDS,
  NOT_ITS_DAY,
} from "./floor-attendance-messages";
import {
  type FloorPanelView,
  type FloorRoom,
  floorNumbers,
  floorRooms,
  floorStatusWords,
  floorTitle,
  isWholeFloorKept,
  presentWords,
  roomButtonWords,
  withRoomTicked,
} from "./floor-attendance-view";
import {
  type AllowedReasons,
  choicesFor,
  FLOOR_CHOICE_WORDS,
  type FloorChoice,
  type FloorChoices,
} from "./floor-choices";
import {
  anyFloorReportAction,
  commanderReportAction,
} from "./floor-report-actions";
import { ReportButton } from "./floor-report-button";

type Choose = (id: string, choice: FloorChoice) => void;
type TickRoom = (residents: Participant[]) => void;

/** An activity as one who may not see Haid and Mandi wajib fills it. */
const NO_REASONS: AllowedReasons = {
  allowsMenstruation: false,
  allowsGhusl: false,
};

/** What a resident's row needs to know of the activity and the month. */
interface RowLimits {
  activity: AllowedReasons;
  ghuslUsedUp: ReadonlySet<string>;
}

/**
 * One resident: name, NIM and the choice of Hadir, Telat or Tidak hadir,
 * with Haid or Mandi wajib where the activity and their dorm allow it.
 * The choice is sent under its own name; Tidak hadir is sent as nothing.
 */
function ResidentRow({
  resident,
  choice,
  limits,
  onChoose,
}: {
  resident: Participant;
  choice: FloorChoice;
  limits: RowLimits;
  onChoose: Choose;
}) {
  const ghuslLeft = !limits.ghuslUsedUp.has(resident.id) || choice === "ghusl";
  const offered = choicesFor(resident.dorm, limits.activity, ghuslLeft);
  // A kept Haid or Mandi wajib shown as Izin can only be left as it is.
  if (choice === "excused") offered.push("excused");
  return (
    <li className={styles.roomRow}>
      <span className={styles.countWho}>
        <b>{resident.name}</b>
        <span className={shared.detail}>{resident.nim}</span>
      </span>
      <select
        className={shared.input}
        value={choice}
        onChange={(event) => {
          const picked = offered.find((each) => each === event.target.value);
          if (picked !== undefined) onChoose(resident.id, picked);
        }}
        aria-label={`Kehadiran ${resident.name}`}
      >
        {offered.map((each) => (
          <option key={each} value={each}>
            {FLOOR_CHOICE_WORDS[each]}
          </option>
        ))}
      </select>
      {choice !== "absent" && (
        <input type="hidden" name={choice} value={resident.id} />
      )}
    </li>
  );
}

/** One room: "Kamar (nomor)" with its count, and its residents. */
function RoomBox({
  room,
  choices,
  limits,
  onChoose,
  onRoom,
}: {
  room: FloorRoom;
  choices: FloorChoices;
  limits: RowLimits;
  onChoose: Choose;
  onRoom: TickRoom;
}) {
  const buttonWords = roomButtonWords(room.residents, choices);
  return (
    <li className={styles.roomBox}>
      <div className={styles.roomHead}>
        <h3 className={styles.roomName}>Kamar {room.room}</h3>
        <span className={shared.detail}>
          {presentWords(room.residents, choices)}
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
            choice={choices[resident.id] ?? "absent"}
            limits={limits}
            onChoose={onChoose}
          />
        ))}
      </ul>
    </li>
  );
}

/**
 * Jumlah · Hadir · Kurang, on top of the floor for those who report it,
 * and "Laporan", which reads what is saved.
 */
function FloorReport({
  view,
  choices,
  byStaff,
}: {
  byStaff: boolean;
  view: Extract<FloorPanelView, { kind: "open" }>;
  choices: FloorChoices;
}) {
  const { activity, floor, residents, kept } = view;
  const report = byStaff ? anyFloorReportAction : commanderReportAction;
  const { total, present, missing } = floorNumbers(residents, choices);
  const isFilled =
    kept !== null &&
    residents.length > 0 &&
    isWholeFloorKept(residents, view.choices);
  const isUnsaved = residents.some(
    ({ id }) => (choices[id] ?? "absent") !== (view.choices[id] ?? "absent"),
  );
  return (
    <>
      <p className={styles.quietLine}>
        <b>
          Jumlah {total} · Hadir {present} · Kurang {missing}
        </b>
      </p>
      <ReportButton
        words={isFilled ? "Laporan" : "Belum diisi"}
        heading={`Laporan Lantai ${floor.floor}`}
        disabled={!isFilled}
        make={() => report(activity.id, floor.dorm, floor.floor)}
      />
      {isFilled && isUnsaved && (
        <p className={styles.quietLine}>
          Laporan memakai presensi yang sudah disimpan. Simpan dulu perubahan
          Anda.
        </p>
      )}
    </>
  );
}

/** The floor's total and a box for each room. */
function FloorRooms({
  residents,
  choices,
  limits,
  onChoose,
  onRoom,
}: {
  residents: Participant[];
  choices: FloorChoices;
  limits: RowLimits;
  onChoose: Choose;
  onRoom: TickRoom;
}) {
  if (residents.length === 0) {
    return <p className={shared.empty}>Belum ada peserta di lantai ini.</p>;
  }
  return (
    <>
      <p className={styles.quietLine}>
        <b>Total lantai: {presentWords(residents, choices)}</b>
      </p>
      <ul className={styles.roomBoxes}>
        {floorRooms(residents).map((room) => (
          <RoomBox
            key={room.room}
            room={room}
            choices={choices}
            limits={limits}
            onChoose={onChoose}
            onRoom={onRoom}
          />
        ))}
      </ul>
    </>
  );
}

/** The "Simpan" for the activity, by the right each asks for. */
function saveActionOf(activity: ActivityRow, byStaff: boolean) {
  // A commander never fills a worship activity: there it is the officer.
  if (isFilledByKerohanian(activity)) {
    return byStaff ? saveWorshipAttendanceAction : saveDutyAttendanceAction;
  }
  if (isFilledByKonsumsi(activity)) {
    return byStaff ? saveMealAttendanceAction : saveMealDutyAttendanceAction;
  }
  return byStaff ? saveAnyFloorAttendanceAction : saveFloorAttendanceAction;
}

/**
 * The form of a floor once the activity has started: a box for each
 * room, each resident with the choice kept, and "Simpan". The form sends which
 * save of the floor it was opened on, so a save made in between is not
 * written over. A meal not saved yet starts with everybody Hadir, kept only
 * by "Simpan". With `unsavedFloors` it also offers "Simpan semua lantai".
 */
function FloorForm({
  view,
  byStaff,
  mayReport,
  unsavedFloors,
}: {
  view: Extract<FloorPanelView, { kind: "open" }>;
  byStaff: boolean;
  mayReport: boolean;
  unsavedFloors?: number[] | undefined;
}) {
  const { activity, floor, day, residents, kept } = view;
  const isFilled = kept !== null && isWholeFloorKept(residents, view.choices);
  const [choices, setChoices] = useState<FloorChoices>(() =>
    isFilledByKonsumsi(activity) && kept === null
      ? Object.fromEntries(residents.map(({ id }) => [id, "present" as const]))
      : view.choices,
  );
  const limits = {
    activity: view.seesReasons ? activity : NO_REASONS,
    ghuslUsedUp: new Set(view.ghuslUsedUp),
  };
  const onChoose: Choose = (id, choice) => {
    setChoices({ ...choices, [id]: choice });
  };
  const onRoom: TickRoom = (inRoom) => {
    setChoices(withRoomTicked(choices, inRoom));
  };
  const [state, save, pending] = useSaveState<FloorFormState, FormData>(
    saveActionOf(activity, byStaff),
    { error: null, done: null, version: kept?.version ?? NOT_COUNTED_YET },
  );
  return (
    <form
      className={styles.countForm}
      onSubmit={(event) => sendForm(event, save)}
    >
      <input type="hidden" name="activityId" value={activity.id} />
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="dorm" value={floor.dorm} />
      <input type="hidden" name="floor" value={floor.floor} />
      <input type="hidden" name="version" value={state.version} />
      <p className={isFilled ? styles.note : styles.warnNote}>
        {floorStatusWords(kept, residents, view.choices)}
      </p>
      {mayReport && (
        <FloorReport view={view} choices={choices} byStaff={byStaff} />
      )}
      <FloorRooms
        residents={residents}
        choices={choices}
        limits={limits}
        onChoose={onChoose}
        onRoom={onRoom}
      />
      <div className={shared.actions}>
        <button type="submit" className={shared.button} disabled={pending}>
          Simpan
        </button>
        {unsavedFloors !== undefined && (
          <button
            type="button"
            className={shared.quiet}
            disabled={pending}
            onClick={(event) => {
              const { form } = event.currentTarget;
              if (form === null) return;
              const sent = new FormData(form);
              sent.set("semua", "1");
              startTransition(() => save(sent));
            }}
          >
            Simpan semua lantai
          </button>
        )}
      </div>
      {unsavedFloors?.map((number) => (
        <input key={number} type="hidden" name="unsaved" value={number} />
      ))}
      <FormMessage state={state} />
    </form>
  );
}

/**
 * What a floor shows: the form once the activity has started on its own
 * day, and before that, or on another day, the line that says when it
 * opens. A floor of a worship activity without anyone the account fills
 * has nothing to save. `byStaff` is for an account that fills it in
 * "Penghitungan kehadiran", not as the floor's commander. `mayReport`
 * is for an account that may make the report of the floor.
 */
export function FloorPart({
  view,
  byStaff,
  mayReport,
  unsavedFloors,
}: {
  view: FloorPanelView;
  byStaff: boolean;
  mayReport: boolean;
  unsavedFloors?: number[];
}) {
  if (view.kind === "not_started") {
    return <p className={styles.warnNote}>{FLOOR_NOT_STARTED_WORDS}</p>;
  }
  if (view.kind === "not_its_day") {
    return <p className={styles.warnNote}>{NOT_ITS_DAY.error}</p>;
  }
  if (view.residents.length === 0 && isFilledByKerohanian(view.activity)) {
    return (
      <p className={shared.empty}>
        Tidak ada peserta yang Anda isi presensinya di lantai ini.
      </p>
    );
  }
  return (
    <FloorForm
      view={view}
      byStaff={byStaff}
      mayReport={mayReport}
      unsavedFloors={unsavedFloors}
    />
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
      <FloorPart view={view} byStaff={false} mayReport />
    </section>
  );
}
