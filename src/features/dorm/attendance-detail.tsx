import shared from "@/ui/data-screen.module.css";
import { shownMoment } from "@/ui/day";
import { toneBadge } from "@/ui/tone-badge";
import styles from "./activities.module.css";
import type {
  AnnouncedAttendance,
  MarkedParticipant,
  PresenceStatus,
} from "./announced-attendance";
import type { MarkReason } from "./count-ids";
import { FLOOR_CHOICE_WORDS } from "./floor-choices";

/**
 * Hadir, Tidak hadir in the look of an absence, or Izin; named Telat,
 * Haid or Mandi wajib where the server sent that reason.
 */
export function PresenceBadge({
  status,
  reason,
}: {
  status: PresenceStatus;
  reason?: MarkReason | undefined;
}) {
  if (status === "leave") {
    const words = reason ? FLOOR_CHOICE_WORDS[reason] : "Izin";
    return <span className={toneBadge("plain")}>{words}</span>;
  }
  if (status === "present") {
    const words = reason === "late" ? FLOOR_CHOICE_WORDS.late : "Hadir";
    return <span className={toneBadge("good")}>{words}</span>;
  }
  return <span className={toneBadge("bad")}>Tidak hadir</span>;
}

function MarkedList({ marked }: { marked: MarkedParticipant[] }) {
  if (marked.length === 0) {
    return (
      <p className={styles.quietLine}>Semua peserta hadir tanpa catatan.</p>
    );
  }
  return (
    <ul className={styles.markedList}>
      {marked.map((row) => (
        <li key={row.studentId} className={styles.markedRow}>
          <span className={styles.countWho}>
            <b>{row.name}</b>
            <span className={shared.detail}>{row.nim}</span>
          </span>
          <PresenceBadge status={row.status} reason={row.reason} />
          <span className={styles.markedNote}>{row.note || "-"}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * What Rincian shows of the attendance: whether BAM announced it, when
 * and by whom, the Ringkasan, and who was absent or has a note. A count
 * that is not announced shows only that.
 */
export function AttendanceDetail({
  attendance,
}: {
  attendance: AnnouncedAttendance | undefined;
}) {
  if (!attendance) {
    return (
      <dl className={styles.facts}>
        <div>
          <dt>Pengumuman BAM</dt>
          <dd>Belum diumumkan</dd>
        </div>
      </dl>
    );
  }
  const { present, absent } = attendance;
  const when = shownMoment(attendance.announcedAt);
  return (
    <>
      <dl className={styles.facts}>
        <div>
          <dt>Pengumuman BAM</dt>
          <dd>
            Sudah diumumkan {when} oleh {attendance.announcedBy}
          </dd>
        </div>
        <div>
          <dt>Ringkasan</dt>
          <dd>
            {present.toLocaleString("id-ID")} hadir ·{" "}
            {absent.toLocaleString("id-ID")} tidak hadir
          </dd>
        </div>
      </dl>
      <MarkedList marked={attendance.marked} />
    </>
  );
}
