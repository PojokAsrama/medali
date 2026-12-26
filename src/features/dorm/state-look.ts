import styles from "./activities.module.css";
import type { ActivityState } from "./activity-state";

/** The look of an activity in Jadwal harian by how far it is; empty for one still to come. */
export function stateLook(state: ActivityState): string {
  if (state === "over") return styles.over ?? "";
  if (state === "running") return styles.running ?? "";
  return "";
}
