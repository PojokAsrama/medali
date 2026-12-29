import Link from "next/link";
import { LevelBadges } from "@/mental-health/screening-badges";
import { LEVEL_NOT_SHARED, NOT_SCREENED } from "@/mental-health/shared-words";
import { recipientsLine } from "@/mental-health/sharing-words";
import shared from "@/ui/data-screen.module.css";
import { DAY } from "@/ui/day";
import { ListPager } from "@/ui/list-pager";
import { toneBadge } from "@/ui/tone-badge";
import styles from "./counselling.module.css";
import { studentPickAddress } from "./pick-address";
import { publishedAddress } from "./published-address";
import {
  PUBLISHED_PAGE_SIZE,
  type PublishedList,
  type PublishedRow,
} from "./published-view";

export const PUBLISHED_HEADING = "Daftar Mahasiswa yang Dipublikasikan";

export const NOTHING_PUBLISHED =
  "Belum ada data kesehatan mental yang dipublikasikan.";

/** "Tingkat": the level when shared, else why there is none. */
function PublishedLevel({ row }: { row: PublishedRow }) {
  if (!row.data.includes("level")) {
    return <span className={styles.sub}>{LEVEL_NOT_SHARED}</span>;
  }
  if (row.level === null) {
    return <span className={shared.emptyCell}>{NOT_SCREENED}</span>;
  }
  return <LevelBadges level={row.level} risk={false} />;
}

function PublishedTableRow({ row }: { row: PublishedRow }) {
  return (
    <tr>
      <td className={shared.rowHeading} data-title="Mahasiswa">
        <b className={shared.typed}>{row.name}</b>
        <small className={shared.detail}>
          {row.nim} · {row.program}
        </small>
      </td>
      <td data-title="Dipublikasikan untuk">
        {recipientsLine(row.recipients)}
      </td>
      <td data-title="Tingkat">
        <PublishedLevel row={row} />
      </td>
      <td data-title="Tanggal publikasi">{DAY.format(row.publishedAt)}</td>
      <td className={shared.rowActions}>
        <Link href={studentPickAddress(row.studentId)} className={shared.quiet}>
          Buka
        </Link>
      </td>
    </tr>
  );
}

/** The students whose data is published now; on a phone each one is a card. */
function PublishedTable({ rows }: { rows: PublishedRow[] }) {
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked}`}>
        <thead>
          <tr>
            <th>Mahasiswa</th>
            <th>Dipublikasikan untuk</th>
            <th>Tingkat</th>
            <th>Tanggal publikasi</th>
            <th>
              <span className={shared.hidden}>Buka</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <PublishedTableRow key={row.studentId} row={row} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * "Daftar Mahasiswa yang Dipublikasikan" of Konselor: how many students
 * have data published now, and one page of them, the latest first.
 * "Buka" opens the tab "Daftar Mahasiswa" with the student picked.
 */
export function PublishedPanel({ list }: { list: PublishedList }) {
  return (
    <section className={`${shared.panel} ${styles.stack}`}>
      <div className={styles.panelHead}>
        <h2 className={shared.heading}>{PUBLISHED_HEADING}</h2>
        <span className={toneBadge("plain")}>
          {list.matching.toLocaleString("id-ID")}
        </span>
      </div>
      {list.matching === 0 ? (
        <p className={shared.empty}>{NOTHING_PUBLISHED}</p>
      ) : (
        <>
          <PublishedTable rows={list.rows} />
          <ListPager
            page={list.page}
            matching={list.matching}
            pageSize={PUBLISHED_PAGE_SIZE}
            noun="mahasiswa"
            keepsPlace
            stepsOnOnePage={false}
            addressOf={publishedAddress}
          />
        </>
      )}
    </section>
  );
}
