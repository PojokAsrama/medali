"use client";

import Link from "next/link";
import { DORM_SHORT_NAMES } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import { ACTIVITIES_ADDRESS } from "./activities-address";
import { FloorPart } from "./floor-attendance-form";
import type { MealDutyView } from "./meal-duty-view";

function addressOf(activityId: string, floor: string): string {
  const params = new URLSearchParams({ makan: activityId });
  if (floor !== "") params.set("makanlantai", floor);
  return `${ACTIVITIES_ADDRESS}?${params.toString()}`;
}

/** For the officer on duty today: the meal and the floor to fill. */
export function MealDutyPanel({ view }: { view: MealDutyView }) {
  const { dorm, activities, activity, floors, panel } = view;
  const picked =
    panel === null ? "" : `${panel.floor.dorm}-${panel.floor.floor}`;
  const unsaved = floors
    .filter((each) => !each.isSaved)
    .map((each) => each.floor.floor);
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Anda petugas Konsumsi hari ini</h2>
      <p className={styles.quietLine}>{DORM_SHORT_NAMES[dorm]}</p>
      {activity === null && (
        <p className={shared.empty}>
          Tidak ada kegiatan makan dengan presensi lantai hari ini.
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
        <p className={shared.empty}>Belum ada lantai yang dibuka.</p>
      )}
      <ul className={styles.chips}>
        {activity !== null &&
          floors.map(({ floor, isSaved }) => {
            const key = `${floor.dorm}-${floor.floor}`;
            return (
              <li key={key}>
                <Link
                  href={addressOf(activity.id, key)}
                  className={styles.choice}
                  aria-current={key === picked ? "true" : undefined}
                  scroll={false}
                >
                  Lantai {floor.floor}
                  {isSaved ? " ✓" : ""}
                </Link>
              </li>
            );
          })}
      </ul>
      {panel !== null && (
        <FloorPart
          // Made anew for each meal and floor, so its boxes hold that save.
          key={`${panel.activity.id} ${picked}`}
          view={panel}
          byStaff={false}
          mayReport={false}
          unsavedFloors={unsaved}
        />
      )}
    </section>
  );
}
