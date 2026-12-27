import { DORM_SHORT_NAMES } from "@/dorms/dorms";
import type { BadgeTone } from "@/ui/badge-tone";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { toneBadge } from "@/ui/tone-badge";
import { CLEARED_NOTE } from "./clearing-words";
import { type FollowUpCloser, FollowUpNote } from "./follow-up-note";
import type { AnnouncedViolation } from "./violation-announcement";
import {
  appealEndOf,
  fileCountsFrom,
  recordStatus,
  type ViolationStatus,
} from "./violation-status";
import {
  punishmentText,
  STATUS_WORDS,
  shownHour,
  UNTYPED_WORDS,
} from "./violation-words";

/** Who looks at a list: staff see the NIM and the dorm, a resident sees a name only. */
export type ListReader = "staff" | "resident";

const STATUS_TONES: Record<ViolationStatus, BadgeTone | null> = {
  bam_clarification: "bad",
  scheduled: null,
  appeal: "warning",
  bam_appeal: "warning",
  appeal_waiting: "warning",
  appeal_accepted: "good",
  escalated: "bad",
  reduced: "good",
  cleared: "good",
};

/** What the status of a violation is drawn from. */
export type StatusOf = Pick<
  AnnouncedViolation,
  | "announcedAt"
  | "fromFile"
  | "appeal"
  | "reduced"
  | "reductionReason"
  | "cleared"
  | "punishment"
>;

/**
 * Where an announced violation stands at `now`: Masa advokasi with the
 * hour it ends, that of BAM with when it starts to count, Advokasi diproses, Advokasi diterima, Naik ke Pengelola,
 * with "advokasi ditolak" when its appeal was rejected, Dikurangi with
 * Dasar pengurangan, Diputihkan without its reason, or Klarifikasi ke BAM. Only the result of an appeal, never its
 * reason.
 */
export function StatusBadge({ row, now }: { row: StatusOf; now: Date }) {
  const { announcedAt, appeal } = row;
  const status = recordStatus(
    announcedAt,
    appeal,
    row.reduced,
    now,
    row.punishment,
    row.fromFile,
    row.cleared,
  );
  return (
    <>
      <span className={toneBadge(STATUS_TONES[status])}>
        {STATUS_WORDS[status]}
      </span>
      {status === "appeal" && (
        <small className={shared.detail}>
          advokasi s.d. {shownHour(appealEndOf(announcedAt))}
        </small>
      )}
      {status === "bam_appeal" && (
        <small className={shared.detail}>
          poin dihitung mulai {shownHour(fileCountsFrom(announcedAt))}
        </small>
      )}
      {appeal === "rejected" && (
        <small className={shared.detail}>advokasi ditolak</small>
      )}
      {status === "cleared" && (
        <small className={shared.detail}>{CLEARED_NOTE}</small>
      )}
      {status === "reduced" && (
        <small className={`${shared.detail} ${shared.typed}`}>
          {row.reductionReason}
        </small>
      )}
    </>
  );
}

/** The points a violation keeps, or "Belum berjenis" while it has no type. */
export function PointsCell({ points }: { points: number | null }) {
  return (
    <td data-title="Poin">
      {points === null ? (
        <span className={toneBadge("plain")}>{UNTYPED_WORDS}</span>
      ) : (
        points
      )}
    </td>
  );
}

function StudentCell({
  row,
  reader,
}: {
  row: AnnouncedViolation;
  reader: ListReader;
}) {
  return (
    <td data-title="Mahasiswa">
      <b className={shared.typed}>{row.name}</b>
      {reader === "staff" && (
        <small className={shared.detail}>
          {row.nim} · {DORM_SHORT_NAMES[row.dorm]}
        </small>
      )}
    </td>
  );
}

/** The titles of the columns of a list of one student's violations. */
export const ONE_STUDENT_TITLES = [
  "Tanggal",
  "Alasan pelanggaran",
  "Poin",
  "Hukuman",
  "Diumumkan",
  "Status",
];

/**
 * The cells of one violation: Tanggal, the student unless the list is of
 * one student, Alasan pelanggaran, Poin, Hukuman with its follow-up not
 * carried out, Diumumkan and Status.
 */
export function ViolationCells({
  row,
  now,
  reader,
  withStudent,
  closer = null,
}: {
  row: AnnouncedViolation;
  now: Date;
  reader: ListReader;
  withStudent: boolean;
  /** Who closes follow-ups here, or null for nobody. */
  closer?: FollowUpCloser | null;
}) {
  return (
    <>
      <td data-title="Tanggal">{shownDay(row.day)}</td>
      {withStudent && <StudentCell row={row} reader={reader} />}
      <td data-title="Alasan pelanggaran">
        <span className={shared.typed}>{row.reason}</span>
      </td>
      <PointsCell points={row.points} />
      <td data-title="Hukuman">
        <span className={shared.typed}>
          {punishmentText(row.punishment, row.otherPunishment)}
        </span>
        <FollowUpNote row={row} closer={closer} />
      </td>
      <td data-title="Diumumkan">{shownHour(row.announcedAt)}</td>
      <td data-title="Status">
        <StatusBadge row={row} now={now} />
      </td>
    </>
  );
}

/**
 * Announced violations as a list: Tanggal, the student unless the list
 * is of one student, Alasan pelanggaran, Poin, Hukuman, Diumumkan and
 * Status.
 */
export function AnnouncedTable({
  rows,
  now,
  reader,
  withStudent,
  closer = null,
}: {
  rows: AnnouncedViolation[];
  now: Date;
  reader: ListReader;
  withStudent: boolean;
  /** Who closes follow-ups here, or null for nobody. */
  closer?: FollowUpCloser | null;
}) {
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked}`}>
        <thead>
          <tr>
            <th>Tanggal</th>
            {withStudent && <th>Mahasiswa</th>}
            <th>Alasan pelanggaran</th>
            <th>Poin</th>
            <th>Hukuman</th>
            <th>Diumumkan</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <ViolationCells
                row={row}
                now={now}
                reader={reader}
                withStudent={withStudent}
                closer={closer}
              />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
