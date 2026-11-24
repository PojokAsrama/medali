import Link from "next/link";
import { type RecapRow, SICK_PAGE_SIZE } from "@/health-notes/sick-list";
import { SickTable } from "@/health-notes/sick-table";
import shared from "@/ui/data-screen.module.css";
import { ListPager } from "@/ui/list-pager";
import board from "./dashboard.module.css";
import {
  NOBODY_SICK_NOW,
  SICK_NOW_HEADING,
  SICK_NOW_LINK,
} from "./dashboard-health-words";
import type { SickNow } from "./dashboard-sick";
import { DORM_HEALTH_ADDRESS } from "./dorm-health-address";
import { DormHealthStatusLabel } from "./dorm-health-status-cell";
import { LISTED_NOUN } from "./dorm-health-words";

/**
 * "Mahasiswa asrama yang sedang sakit": one page of the residents sick
 * now, written as Kesehatan writes them, each status as plain text, with
 * the way to the list on Kesehatan. On a phone each resident is a card.
 */
export function SickNowTable({
  sick,
  addressOf,
}: {
  sick: SickNow;
  /** The address of a page of the table. */
  addressOf: (page: number) => string;
}) {
  const status = (row: RecapRow) => (
    <DormHealthStatusLabel status={sick.statuses[row.id] ?? null} />
  );
  return (
    <>
      <h3 className={board.subheading}>{SICK_NOW_HEADING}</h3>
      {sick.matching === 0 ? (
        <p className={shared.empty}>{NOBODY_SICK_NOW}</p>
      ) : (
        <>
          <SickTable rows={sick.rows} status={status} />
          <ListPager
            page={sick.page}
            matching={sick.matching}
            pageSize={SICK_PAGE_SIZE}
            noun={LISTED_NOUN}
            keepsPlace
            stepsOnOnePage={false}
            addressOf={addressOf}
          />
        </>
      )}
      <p className={board.more}>
        <Link href={DORM_HEALTH_ADDRESS}>{SICK_NOW_LINK}</Link>
      </p>
    </>
  );
}
