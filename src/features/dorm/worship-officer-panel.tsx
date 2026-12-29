"use client";

import Link from "next/link";
import { useCallback } from "react";
import { WORSHIP_GROUP_WORDS } from "@/dorms/worship-groups";
import styles from "./activities.module.css";
import { activitiesAddress } from "./activities-address";
import { dayWords } from "./activity-words";
import { RosterPanel } from "./roster-panel";
import {
  changeOfficerAction,
  searchGroupResidentsAction,
} from "./worship-officer-actions";
import type { OfficerPanelView } from "./worship-officer-view";

/** "Petugas Kerohanian" of one group. */
export function OfficerPanel({
  view,
  today,
}: {
  view: OfficerPanelView;
  today: string;
}) {
  const { group, groups, day } = view;
  const search = useCallback(
    (text: string) => searchGroupResidentsAction(group, text),
    [group],
  );
  return (
    <RosterPanel
      view={view}
      today={today}
      about={`${WORSHIP_GROUP_WORDS[group]} · ${dayWords(day)}`}
      roster={{
        title: "Petugas Kerohanian",
        list: "petugas",
        group,
        ineligible: "Tidak lagi penghuni kelompok ini; tidak dapat mengisi.",
        change: changeOfficerAction,
        search,
      }}
    >
      {groups.length > 1 && (
        <ul className={styles.chips}>
          {groups.map((each) => (
            <li key={each}>
              <Link
                href={activitiesAddress(
                  {
                    view: "petugas",
                    day,
                    page: 1,
                    counted: null,
                    floor: null,
                    group: each,
                  },
                  today,
                )}
                className={styles.choice}
                aria-current={each === group ? "true" : undefined}
                scroll={false}
              >
                {WORSHIP_GROUP_WORDS[each]}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </RosterPanel>
  );
}
