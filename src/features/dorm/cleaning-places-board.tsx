"use client";

import { useState } from "react";
import { DORM_NAMES, type DormId } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import { dayWords } from "./activity-words";
import { ChangeButton } from "./change-button";
import styles from "./cleaning.module.css";
import {
  removeCleaningPlaceAction,
  restoreCleaningPlaceAction,
} from "./cleaning-actions";
import { CleaningFloorForm } from "./cleaning-floor-form";
import { CleaningPasteBox } from "./cleaning-paste-box";
import { ChangePlaceForm, JoinPlacesForm } from "./cleaning-place-edit-forms";
import {
  mismatchHelp,
  mismatchWords,
  type PlaceFloor,
  placeFloors,
  placesToSet,
} from "./cleaning-place-floors";
import { AddPlaceForm } from "./cleaning-place-form";
import type { ListedPlace, PlaceStart } from "./cleaning-place-list";
import { type RollingPlan, startAtOnce } from "./cleaning-rolling";
import { roomWords } from "./cleaning-rows";
import type { RoomWithStudents } from "./rooms-with-students";

/** The places of one dorm, with its rooms with students. */
export interface DormPlaces {
  dorm: DormId;
  places: ListedPlace[];
  rooms: RoomWithStudents[];
  /** How its places move. */
  plan: RollingPlan;
  /** The places that hold a room this round already. */
  running: string[];
}

/** What the board says after a change. */
interface Said {
  text: string;
  /** The place "Urungkan" brings back, after a removal only. */
  removedId: string | null;
}

/** What every part of the board needs to know. */
interface BoardScope {
  mayManage: boolean;
  today: string;
  /** The number of the room each place is in now, by the place. */
  turns: Record<string, string>;
  onSaid: (said: Said) => void;
}

function startWords(start: PlaceStart): string {
  const room =
    start.firstRoomNumber === null
      ? "kamar awalnya sudah dihapus"
      : roomWords(start.firstRoomNumber);
  return `Kamar awal: ${room}, mulai ${dayWords(start.startsOn)}`;
}

/** Where a place is now and where it started. */
function PlaceTurnLines({
  place,
  turns,
}: {
  place: ListedPlace;
  turns: Record<string, string>;
}) {
  const number = turns[place.id];
  return (
    <>
      {number !== undefined && (
        <small className={shared.detail}>Sekarang: {roomWords(number)}</small>
      )}
      {place.start && (
        <small className={shared.detail}>{startWords(place.start)}</small>
      )}
    </>
  );
}

function PlaceItem({
  place,
  others,
  group,
  scope,
}: {
  place: ListedPlace;
  /** The other places of its floor, which it can be joined with. */
  others: ListedPlace[];
  group: DormPlaces;
  scope: BoardScope;
}) {
  const [open, setOpen] = useState<"change" | "join" | null>(null);
  const told = {
    onClose: () => setOpen(null),
    onDone: (text: string) => scope.onSaid({ text, removedId: null }),
  };

  if (open === "change") {
    return (
      <li className={styles.place}>
        <ChangePlaceForm
          place={place}
          rooms={group.rooms}
          startsOn={startAtOnce(group.plan, scope.today)}
          {...told}
        />
      </li>
    );
  }
  if (open === "join") {
    return (
      <li className={styles.place}>
        <JoinPlacesForm place={place} others={others} {...told} />
      </li>
    );
  }
  return (
    <li className={styles.place}>
      <span>
        {place.name}
        <PlaceTurnLines place={place} turns={scope.turns} />
      </span>
      {scope.mayManage && (
        <div className={styles.placeActions}>
          <button
            type="button"
            className={shared.link}
            onClick={() => setOpen("change")}
          >
            Ubah
          </button>
          {others.length > 0 && (
            <button
              type="button"
              className={shared.link}
              onClick={() => setOpen("join")}
            >
              Gabungkan
            </button>
          )}
          <ChangeButton
            send={() => removeCleaningPlaceAction(place.id)}
            question={`Hapus tempat ${place.name}? Jadwal sebelum hari ini tetap tersimpan.`}
            look={shared.danger}
            onDone={(text) => scope.onSaid({ text, removedId: place.id })}
          >
            Hapus
          </ChangeButton>
        </div>
      )}
    </li>
  );
}

function FloorPlaces({
  floor,
  group,
  scope,
}: {
  floor: PlaceFloor;
  group: DormPlaces;
  scope: BoardScope;
}) {
  const [arranging, setArranging] = useState(false);
  const mismatch = mismatchWords(floor);
  return (
    <div>
      {mismatch !== null && (
        <p className={styles.warning}>
          <b>{mismatch}.</b> {scope.mayManage && mismatchHelp(floor)}
        </p>
      )}
      {floor.places.length > 0 && (
        <details>
          <summary className={shared.link}>
            Lantai {floor.floor} ({floor.places.length.toLocaleString("id-ID")}{" "}
            tempat)
          </summary>
          <ul className={styles.places}>
            {floor.places.map((place) => (
              <PlaceItem
                key={place.id}
                place={place}
                others={floor.places.filter((other) => other.id !== place.id)}
                group={group}
                scope={scope}
              />
            ))}
          </ul>
        </details>
      )}
      {arranging ? (
        <CleaningFloorForm
          group={group}
          floor={floor.floor}
          today={scope.today}
          turns={scope.turns}
          onClose={() => setArranging(false)}
          onDone={(text) => scope.onSaid({ text, removedId: null })}
        />
      ) : (
        scope.mayManage &&
        floor.rooms > 0 && (
          <button
            type="button"
            className={shared.link}
            onClick={() => setArranging(true)}
          >
            Atur sektor lantai {floor.floor}
          </button>
        )
      )}
    </div>
  );
}

/** The places that take no part in the order until they are set. */
function PlacesToSet({
  places,
  group,
  scope,
}: {
  places: ListedPlace[];
  group: DormPlaces;
  scope: BoardScope;
}) {
  if (places.length === 0) return null;
  return (
    <div>
      <p className={styles.warning}>
        {places.length.toLocaleString("id-ID")} tempat belum punya lantai dan
        kamar awal, jadi belum ikut giliran.
        {scope.mayManage && " Isi lewat Ubah."}
      </p>
      <ul className={styles.places}>
        {places.map((place) => (
          <PlaceItem
            key={place.id}
            place={place}
            others={[]}
            group={group}
            scope={scope}
          />
        ))}
      </ul>
    </div>
  );
}

function DormBox({ group, scope }: { group: DormPlaces; scope: BoardScope }) {
  const { dorm, places, rooms } = group;
  return (
    <li className={styles.box}>
      <b>{DORM_NAMES[dorm]}</b>
      <PlacesToSet places={placesToSet(places)} group={group} scope={scope} />
      {placeFloors(places, rooms).map((floor) => (
        <FloorPlaces
          key={floor.floor}
          floor={floor}
          group={group}
          scope={scope}
        />
      ))}
      {places.length === 0 && (
        <p className={shared.emptySection}>Belum ada tempat.</p>
      )}
      <span className={styles.quiet}>
        {rooms.length.toLocaleString("id-ID")} kamar berisi mahasiswa
      </span>
    </li>
  );
}

/**
 * Tempat pembersihan: the places of each dorm shown, floor by floor, with
 * where each starts in the order, and those that still need a floor
 * and a room. An account that may change them gets "Atur sektor" for a
 * floor, "Ubah", "Gabungkan" and "Hapus" for a place, and the form that
 * adds one. The message of a change stays here,
 * after a removal with "Urungkan", as the place itself leaves the list.
 */
export function CleaningPlacesBoard({
  groups,
  mayManage,
  formDorm,
  today,
  turns,
}: {
  groups: DormPlaces[];
  /** Whether the account may change the places, or only see them. */
  mayManage: boolean;
  /** The dorm the form that adds a place starts on. */
  formDorm: DormId;
  today: string;
  turns: Record<string, string>;
}) {
  const [said, setSaid] = useState<Said | null>(null);
  const scope: BoardScope = { mayManage, today, turns, onSaid: setSaid };
  return (
    <>
      <ul className={styles.boxes}>
        {groups.map((group) => (
          <DormBox key={group.dorm} group={group} scope={scope} />
        ))}
      </ul>
      {said && (
        <div className={styles.said} role="status">
          <span className={shared.done}>{said.text}</span>
          {said.removedId && (
            <ChangeButton
              send={() => restoreCleaningPlaceAction(said.removedId ?? "")}
              question={null}
              look={shared.link}
              onDone={(text) => setSaid({ text, removedId: null })}
            >
              Urungkan
            </ChangeButton>
          )}
        </div>
      )}
      {mayManage && (
        <>
          <CleaningPasteBox groups={groups} today={today} />
          <AddPlaceForm
            // Made anew for each dorm picked above, so it starts on that one.
            key={formDorm}
            dorms={groups}
            formDorm={formDorm}
            today={today}
          />
        </>
      )}
    </>
  );
}
