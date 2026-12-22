import Link from "next/link";
import { roomWords } from "@/health-notes/health-words";
import shared from "@/ui/data-screen.module.css";
import { DAY } from "@/ui/day";
import { ListPager } from "@/ui/list-pager";
import { toneBadge } from "@/ui/tone-badge";
import { ConsentBadge } from "./consent-badge";
import styles from "./counselling.module.css";
import { studentPickAddress } from "./pick-address";
import { REFERRALS_PAGE_SIZE, referralAddress } from "./referral-address";
import type { ReferralList, ReferralRow } from "./referral-view";
import { SCHEDULE_STATUS_WORDS } from "./schedule-words";

export const REFERRAL_NOTE =
  "Penanda awal dari BAM - Kesehatan berdasarkan pengamatan, bukan hasil asesmen.";

export const NO_REFERRALS = "Belum ada rujukan dari asrama.";

/** "Jadwal aktif" of a student without an active request. */
export const NO_ACTIVE_SCHEDULE = "Tidak ada";

function ReferralTableRow({
  row,
  mayFollowUp,
}: {
  row: ReferralRow;
  mayFollowUp: boolean;
}) {
  return (
    <tr>
      <td className={shared.rowHeading} data-title="Mahasiswa">
        <b className={shared.typed}>{row.name}</b>
        <small className={shared.detail}>
          {row.nim} · {row.program}
        </small>
      </td>
      <td data-title="Kamar">{roomWords(row.dorm, row.room)}</td>
      <td data-title="Pengamatan">
        <span className={shared.typed}>{row.observation}</span>
      </td>
      <td data-title="Ditandai">
        {DAY.format(row.markedAt)}
        <small className={shared.detail}>{row.markedBy}</small>
      </td>
      <td data-title="Persetujuan">
        <ConsentBadge status={row.consent} />
      </td>
      <td data-title="Jadwal aktif">
        {row.activeSchedule === null ? (
          <span className={shared.emptyCell}>{NO_ACTIVE_SCHEDULE}</span>
        ) : (
          SCHEDULE_STATUS_WORDS[row.activeSchedule]
        )}
      </td>
      <td className={shared.rowActions}>
        {mayFollowUp && (
          <Link
            href={studentPickAddress(row.studentId)}
            className={shared.quiet}
          >
            Tindak lanjuti
          </Link>
        )}
      </td>
    </tr>
  );
}

/** The referred residents; on a phone each one is a card. */
function ReferralTable({
  rows,
  mayFollowUp,
}: {
  rows: ReferralRow[];
  mayFollowUp: boolean;
}) {
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked}`}>
        <thead>
          <tr>
            <th>Mahasiswa</th>
            <th>Kamar</th>
            <th>Pengamatan</th>
            <th>Ditandai</th>
            <th>Persetujuan</th>
            <th>Jadwal aktif</th>
            <th>
              <span className={shared.hidden}>Tindak lanjuti</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <ReferralTableRow
              key={row.studentId}
              row={row}
              mayFollowUp={mayFollowUp}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * "Rujukan potensi kesehatan mental dari asrama" of Konselor: how many
 * residents the dorm marked "perlu dirujuk ke konselor", and one page of
 * them, the newest mark first, each with what is already under way.
 * "Tindak lanjuti" opens the tab "Daftar Mahasiswa" with the student
 * picked on "Persetujuan konseling".
 */
export function ReferralPanel({
  list,
  mayFollowUp = false,
}: {
  list: ReferralList;
  /** "Tindak lanjuti", for an account that may manage the consent. */
  mayFollowUp?: boolean;
}) {
  return (
    <section className={`${shared.panel} ${styles.stack}`}>
      <div className={styles.panelHead}>
        <h2 className={shared.heading}>
          Rujukan potensi kesehatan mental dari asrama
        </h2>
        <span className={toneBadge("plain")}>
          {list.matching.toLocaleString("id-ID")}
        </span>
      </div>
      <p className={styles.sub}>{REFERRAL_NOTE}</p>
      {list.matching === 0 ? (
        <p className={shared.empty}>{NO_REFERRALS}</p>
      ) : (
        <>
          <ReferralTable rows={list.rows} mayFollowUp={mayFollowUp} />
          <ListPager
            page={list.page}
            matching={list.matching}
            pageSize={REFERRALS_PAGE_SIZE}
            noun="rujukan"
            keepsPlace
            stepsOnOnePage={false}
            addressOf={referralAddress}
          />
        </>
      )}
    </section>
  );
}
