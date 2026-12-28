import shared from "@/ui/data-screen.module.css";
import { shownMoment } from "@/ui/day";
import type { DutyRow } from "./duty-view";

/** "Diubah": who changed the days last and when, or "-" when never set. */
export function ChangedCell({ row }: { row: DutyRow }) {
  if (row.changedBy === null || row.changedAt === null) return <>-</>;
  return (
    <>
      <span className={shared.typed}>{row.changedBy}</span>
      <small className={shared.detail}>{shownMoment(row.changedAt)}</small>
    </>
  );
}
