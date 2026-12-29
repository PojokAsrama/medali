import Link from "next/link";
import shared from "@/ui/data-screen.module.css";
import { shownMoment } from "@/ui/day";
import styles from "./activities.module.css";
import { ACTIVITIES_ADDRESS } from "./activities-address";
import { dayWords } from "./activity-words";
import {
  pickTomorrowGuardAction,
  searchTomorrowGuardAction,
} from "./dorm-guard-actions";
import { GuardPicker } from "./dorm-guard-picker";
import type { GuardFloor, GuardView } from "./dorm-guard-view";
import { floorPlaceWords } from "./floor-attendance-view";

function addressOf(activityId: string, floor: string): string {
  const params = new URLSearchParams({ jaga: activityId });
  if (floor !== "") params.set("jagalantai", floor);
  return `${ACTIVITIES_ADDRESS}?${params.toString()}`;
}

function Floor({ floor }: { floor: GuardFloor }) {
  if (floor.kind !== "open") {
    return <p className={shared.empty}>Kegiatan ini belum dimulai.</p>;
  }
  return (
    <>
      <p className={styles.quietLine}>
        {floor.savedAt === null
          ? "Belum diisi."
          : `${floor.present}. Terakhir disimpan ${shownMoment(floor.savedAt)} oleh ${floor.savedBy}.`}
      </p>
      {floor.rooms.map(({ room, residents }) => (
        <section key={room} className={styles.part}>
          <h3 className={shared.sectionHeading}>Kamar {room}</h3>
          <ul className={styles.countList}>
            {residents.map((resident) => (
              <li key={resident.id} className={styles.countRow}>
                <span className={styles.countWho}>{resident.name}</span>
                <span className={shared.detail}>{resident.word}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function Tomorrow({ tomorrow }: { tomorrow: GuardView["tomorrow"] }) {
  const { day, guard, mayPick } = tomorrow;
  return (
    <section className={styles.part}>
      <h3 className={shared.sectionHeading}>Jaga besok · {dayWords(day)}</h3>
      {guard !== null && <p className={styles.countWho}>{guard.name}</p>}
      {guard === null && !mayPick && (
        <p className={shared.empty}>
          Belum ditunjuk. Anda dapat menunjuk mulai pukul 21.00 WIB.
        </p>
      )}
      {mayPick && (
        <GuardPicker
          day={day}
          search={searchTomorrowGuardAction}
          save={pickTomorrowGuardAction}
        />
      )}
    </section>
  );
}

/** For the Jaga of today: every floor of both dorms, with nothing to save. */
export function DormGuardPanel({ view }: { view: GuardView }) {
  const { activities, activity, floors, floor, tomorrow } = view;
  const picked =
    floor?.kind === "open" ? `${floor.floor.dorm}-${floor.floor.floor}` : "";
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Jaga asrama hari ini</h2>
      <p className={styles.quietLine}>
        Presensi lantai kedua asrama. Hanya untuk dilihat.
      </p>
      {activity === null && (
        <p className={shared.empty}>
          Tidak ada kegiatan dengan presensi lantai hari ini.
        </p>
      )}
      <ul className={styles.chips}>
        {activities.map((each) => (
          <li key={each.id}>
            <Link
              href={addressOf(each.id, "")}
              className={styles.choice}
              aria-current={each.id === activity?.id ? "true" : undefined}
              scroll={false}
            >
              {each.startTime} · {each.name}
            </Link>
          </li>
        ))}
      </ul>
      <ul className={styles.chips}>
        {activity !== null &&
          floors.map((each) => {
            const key = `${each.dorm}-${each.floor}`;
            return (
              <li key={key}>
                <Link
                  href={addressOf(activity.id, key)}
                  className={styles.choice}
                  aria-current={key === picked ? "true" : undefined}
                  scroll={false}
                >
                  {floorPlaceWords(each)}
                </Link>
              </li>
            );
          })}
      </ul>
      {floor !== null && <Floor floor={floor} />}
      <Tomorrow tomorrow={tomorrow} />
    </section>
  );
}
