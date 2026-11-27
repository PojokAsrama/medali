import {
  DORM_GROUP_IDS,
  type DormGroup,
  dormGroupName,
  dormsOfGroup,
} from "@/dorms/dorm-groups";
import { DORM_IDS, type DormId } from "@/dorms/dorms";
import { dormsOf } from "./activity-audience";
import { TWO_DORMS } from "./activity-ids";
import { audienceWords } from "./activity-words";

/*
 * The Asrama choice of Dashboard asrama. Read by the screen parts in the
 * browser too, so nothing here may take from the database code.
 */

const EVERY_DORM = "semua";

export type DashboardDormChoice =
  | typeof TWO_DORMS
  | typeof EVERY_DORM
  | DormGroup;

/** The Asrama choices, in the order Dashboard asrama offers them. */
export const DASHBOARD_DORM_CHOICES: readonly DashboardDormChoice[] = [
  TWO_DORMS,
  EVERY_DORM,
  ...DORM_GROUP_IDS,
];

/** The choice Dashboard asrama opens on. */
export const START_DORM_CHOICE: DashboardDormChoice = TWO_DORMS;

/** The dorms a choice counts: Wismantara is one, for its men and its women. */
export function dormsOfChoice(choice: DashboardDormChoice): readonly DormId[] {
  if (choice === TWO_DORMS) return dormsOf(TWO_DORMS);
  if (choice === EVERY_DORM) return DORM_IDS;
  return dormsOfGroup(choice);
}

export function dormChoiceWords(choice: DashboardDormChoice): string {
  if (choice === TWO_DORMS) return audienceWords(TWO_DORMS);
  if (choice === EVERY_DORM) return "Semua asrama";
  return dormGroupName(choice);
}

/** The line under the title: the dorms the choice counts. */
export function dashboardLede(choice: DashboardDormChoice): string {
  const dorms =
    choice === EVERY_DORM
      ? "Asrama Wismantara, Dana Rakca, dan Cipta Bakti"
      : dormChoiceWords(choice);
  return `Rekap kegiatan dan perizinan penghuni ${dorms}.`;
}
