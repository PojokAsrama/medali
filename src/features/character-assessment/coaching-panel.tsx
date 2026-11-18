import Link from "next/link";
import type { ReactNode } from "react";
import { rerataOf } from "@/character-scores/assessment-score";
import { CoachingLevelBadge } from "@/character-scores/coaching-level-badge";
import {
  LISTED_BELOW_RERATA,
  LISTED_BELOW_SCORE,
} from "@/character-scores/coaching-need";
import { shownRerata } from "@/character-scores/shown-rerata";
import { shownScore } from "@/decimal-score";
import shared from "@/ui/data-screen.module.css";
import { ListPager } from "@/ui/list-pager";
import { valueNameOf } from "@/ui/medali-values";
import { ProfileNameLink } from "@/ui/profile-name-link";
import {
  type AssessmentParams,
  assessmentAddress,
  COACHING_PAGE_SIZE,
} from "./assessment-address";
import styles from "./character-assessment.module.css";
import type { CoachingList, CoachingRow } from "./coaching-list";

export const NO_COACHING =
  "Tidak ada mahasiswa yang teridentifikasi perlu pembinaan.";

/** What the column Konseling shows for a student, for the one role that has it. */
export type CounsellingCell = (row: CoachingRow) => ReactNode;

function CoachingRowCells({
  row,
  counsellingCell,
  params,
}: {
  row: CoachingRow;
  counsellingCell: CounsellingCell | null;
  params: AssessmentParams;
}) {
  const { level, weakest } = row.need;
  return (
    <tr>
      <td className={shared.rowHeading} data-title="Mahasiswa">
        <ProfileNameLink
          name={row.name}
          href={assessmentAddress({ ...params, profileId: row.id })}
        />
        <small className={shared.detail}>
          {row.nim} · {row.program}
        </small>
      </td>
      <td data-title="Tingkat">
        <CoachingLevelBadge level={level} />
      </td>
      <td className={styles.strong} data-title="Rerata MEDALI">
        {shownRerata(rerataOf(row.scores))}
      </td>
      <td data-title="Aspek terlemah">
        {valueNameOf(weakest)}{" "}
        <span className={styles.weakScore}>
          {shownScore(row.scores[weakest])}
        </span>
      </td>
      {counsellingCell && (
        <td data-title="Konseling">{counsellingCell(row)}</td>
      )}
    </tr>
  );
}

function CoachingTable({
  rows,
  counsellingCell,
  params,
}: {
  rows: readonly CoachingRow[];
  counsellingCell: CounsellingCell | null;
  params: AssessmentParams;
}) {
  if (rows.length === 0) return <p className={shared.empty}>{NO_COACHING}</p>;
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked}`}>
        <thead>
          <tr>
            <th>Mahasiswa</th>
            <th>Tingkat</th>
            <th>Rerata MEDALI</th>
            <th>Aspek terlemah</th>
            {counsellingCell && <th>Konseling</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <CoachingRowCells
              key={row.id}
              row={row}
              counsellingCell={counsellingCell}
              params={params}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** "Tampilkan semua (n)" under the first rows, or the pages of the full list. */
function CoachingMore({
  list,
  params,
}: {
  list: CoachingList;
  params: AssessmentParams;
}) {
  if (list.showsAll) {
    if (list.matching === 0) return null;
    return (
      <ListPager
        page={list.page}
        matching={list.matching}
        pageSize={COACHING_PAGE_SIZE}
        noun="mahasiswa"
        keepsPlace
        stepsOnOnePage={false}
        addressOf={(page) =>
          assessmentAddress({ ...params, coachingPage: page })
        }
      />
    );
  }
  if (list.matching <= list.rows.length) return null;
  const allAddress = assessmentAddress({
    ...params,
    coachingAll: true,
    coachingPage: 1,
  });
  return (
    <p className={styles.more}>
      <Link href={allAddress} className={shared.link} scroll={false}>
        Tampilkan semua ({list.matching.toLocaleString("id-ID")})
      </Link>
    </p>
  );
}

/**
 * "Teridentifikasi perlu pembinaan": the students the account sees whose
 * latest assessment is low, with how serious it is and their weakest
 * value. The column Konseling shows only with `counsellingCell`. On a
 * phone each student is a block of its own.
 */
export function CoachingPanel({
  list,
  params,
  counsellingCell = null,
}: {
  list: CoachingList;
  params: AssessmentParams;
  counsellingCell?: CounsellingCell | null;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Teridentifikasi perlu pembinaan</h2>
      <p className={styles.sub}>
        Dari hasil asesmen karakter (rerata di bawah {LISTED_BELOW_RERATA} atau
        satu nilai di bawah {LISTED_BELOW_SCORE}). Penilai Mahasiswa dapat
        memanggil mahasiswa untuk konseling bila diperlukan.
      </p>
      <CoachingTable
        rows={list.rows}
        counsellingCell={counsellingCell}
        params={params}
      />
      <CoachingMore list={list} params={params} />
    </section>
  );
}
