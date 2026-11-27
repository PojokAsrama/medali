import { DORM_IDS, DORM_NAMES, type DormId } from "@/dorms/dorms";
import { TWO_DORMS } from "./activity-ids";
import { audienceWords } from "./activity-words";

/*
 * The Asrama choice of Dashboard asrama. Read by the screen parts in the
 * browser too, so nothing here may take from the database code.
 */

/** The Asrama choices, in the order Dashboard asrama offers them. */
export const DASHBOARD_DORM_CHOICES = [
  TWO_DORMS,
  "semua",
  "wismantara",
  "dana_rakca",
  "cipta_bakti",
] as const;

export type DashboardDormChoice = (typeof DASHBOARD_DORM_CHOICES)[number];

/** The choice Dashboard asrama opens on. */
export const START_DORM_CHOICE: DashboardDormChoice = TWO_DORMS;

/** The dorms each choice counts: Wismantara is one, for its men and its women. */
const CHOICE_DORMS: Record<DashboardDormChoice, readonly DormId[]> = {
  [TWO_DORMS]: ["dana_rakca", "cipta_bakti"],
  semua: DORM_IDS,
  wismantara: ["wismantara_putra", "wismantara_putri"],
  dana_rakca: ["dana_rakca"],
  cipta_bakti: ["cipta_bakti"],
};

const CHOICE_WORDS: Record<DashboardDormChoice, string> = {
  [TWO_DORMS]: audienceWords(TWO_DORMS),
  semua: "Semua asrama",
  wismantara: "Asrama Wismantara",
  dana_rakca: DORM_NAMES.dana_rakca,
  cipta_bakti: DORM_NAMES.cipta_bakti,
};

export function dormsOfChoice(choice: DashboardDormChoice): readonly DormId[] {
  return CHOICE_DORMS[choice];
}

export function dormChoiceWords(choice: DashboardDormChoice): string {
  return CHOICE_WORDS[choice];
}

/** The line under the title: the dorms the choice counts. */
export function dashboardLede(choice: DashboardDormChoice): string {
  const dorms =
    choice === "semua"
      ? "Asrama Wismantara, Dana Rakca, dan Cipta Bakti"
      : dormChoiceWords(choice);
  return `Rekap kegiatan dan perizinan penghuni ${dorms}.`;
}
