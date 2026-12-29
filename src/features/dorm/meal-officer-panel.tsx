"use client";

import { dayWords } from "./activity-words";
import {
  changeMealOfficerAction,
  searchMealResidentsAction,
} from "./meal-officer-actions";
import type { MealOfficerPanelView } from "./meal-officer-view";
import { type Roster, RosterPanel } from "./roster-panel";

const MEAL_ROSTER: Roster = {
  title: "Petugas Konsumsi",
  list: "konsumsi",
  ineligible:
    "Tidak lagi penghuni Dana Rakca atau Cipta Bakti; tidak dapat mengisi.",
  change: changeMealOfficerAction,
  search: searchMealResidentsAction,
};

/** "Petugas Konsumsi": one staff list and one schedule for both dorms. */
export function MealOfficerPanel({
  view,
  today,
}: {
  view: MealOfficerPanelView;
  today: string;
}) {
  return (
    <RosterPanel
      view={view}
      today={today}
      about={dayWords(view.day)}
      roster={MEAL_ROSTER}
    />
  );
}
