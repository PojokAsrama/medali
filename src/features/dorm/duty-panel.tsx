"use client";

import Link from "next/link";
import { WORSHIP_GROUP_WORDS } from "@/dorms/worship-groups";
import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import { ACTIVITIES_ADDRESS } from "./activities-address";
import type { DutyView } from "./duty-view";
import { FloorPart } from "./floor-attendance-form";
import { floorPlaceWords } from "./floor-attendance-view";

function addressOf(activityId: string, floor: string): string {
  const params = new URLSearchParams({ tugas: activityId });
  if (floor !== "") params.set("tugaslantai", floor);
  return `${ACTIVITIES_ADDRESS}?${params.toString()}`;
}

/** For the officer on duty today: the worship activity and floor to fill. */
export function DutyPanel({ view }: { view: DutyView }) {
  const { group, activities, activity, floors, panel } = view;
  const picked =
    panel === null ? "" : `${panel.floor.dorm}-${panel.floor.floor}`;
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Anda petugas Kerohanian hari ini</h2>
      <p className={styles.quietLine}>{WORSHIP_GROUP_WORDS[group]}</p>
      {activity === null && (
        <p className={shared.empty}>
          Tidak ada kegiatan ibadah dengan presensi lantai hari ini.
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
      {activity !== null && floors.length === 0 && (
        <p className={shared.empty}>
          Belum ada lantai yang dibuka untuk tugas Anda.
        </p>
      )}
      <ul className={styles.chips}>
        {activity !== null &&
          floors.map((floor) => {
            const key = `${floor.dorm}-${floor.floor}`;
            return (
              <li key={key}>
                <Link
                  href={addressOf(activity.id, key)}
                  className={styles.choice}
                  aria-current={key === picked ? "true" : undefined}
                  scroll={false}
                >
                  {floorPlaceWords(floor)}
                </Link>
              </li>
            );
          })}
      </ul>
      {panel !== null && (
        <FloorPart
          // Made anew for each activity and floor, so its boxes hold that save.
          key={`${panel.activity.id} ${picked}`}
          view={panel}
          byStaff={false}
          mayReport={false}
        />
      )}
    </section>
  );
}
