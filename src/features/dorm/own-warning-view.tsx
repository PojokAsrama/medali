import Link from "next/link";
import { NumberCard } from "@/ui/number-cards";
import type { OwnWarning } from "./own-warning";
import { RejectedTable } from "./rejected-table";
import { VIOLATIONS_ADDRESS } from "./violation-address";
import {
  PROPOSAL_LEVEL,
  SP_REJECTIONS,
  type WarningLevel,
} from "./warning-ids";
import { nextLevel, progressOf, type WarningStanding } from "./warning-rule";
import { callWords, causeWords, receivedWords } from "./warning-words";
import styles from "./warnings.module.css";

/**
 * The warning on Kegiatan asrama of a resident with a rejected
 * clarification or an SP in the running semester, as in the prototype:
 * how many were rejected, the SP they are called for, their SP, and
 * after an SP that one more rejection leads to the next, only when it
 * would. Nothing for others.
 */
export function ActivitiesWarning({ warning }: { warning: OwnWarning }) {
  const { standing } = warning;
  const mark = standing.issued;
  if (standing.rejected === 0 && mark === null) return null;
  const after = levelAfterOneMore(warning.standing);
  return (
    <p className={styles.callBox}>
      {standing.rejected > 0 && (
        <>
          <b>{standing.rejected} klarifikasi kehadiran Anda ditolak</b> pada
          semester {warning.semesterTitle}.{" "}
        </>
      )}
      {standing.level !== null && (
        <>
          Anda masuk <b>penetapan SP {standing.level}</b> oleh Pengelola Asrama.{" "}
        </>
      )}
      {mark !== null && (
        <>
          Status saat ini: <b>SP {mark}</b>.{" "}
        </>
      )}
      {after !== null && <>{oneMoreRejection(after)} </>}
      <Link href={VIOLATIONS_ADDRESS}>Lihat di menu Pelanggaran asrama</Link>
    </p>
  );
}

/**
 * The SP one more rejected clarification calls for, of a resident with
 * an SP and not called now; null when it would call for none.
 */
function levelAfterOneMore(
  standing: WarningStanding & { level: WarningLevel | null },
): WarningLevel | null {
  if (standing.issued === null || standing.level !== null) return null;
  const next = nextLevel(standing.issued);
  if (next === null) return null;
  return standing.rejected === SP_REJECTIONS[next] - 1 ? next : null;
}

function oneMoreRejection(level: WarningLevel): string {
  const proposal =
    level === PROPOSAL_LEVEL ? " dan pengajuan hukuman disiplin" : "";
  return `Satu kali lagi klarifikasi kehadiran ditolak akan memicu SP ${level}${proposal}.`;
}

/** "Menuju panggilan SP 1" or "Menuju" the SP after it, with the count, among the resident's numbers. */
export function WarningProgressCard({ warning }: { warning: OwnWarning }) {
  const progress = progressOf(warning.standing);
  return (
    <NumberCard
      label={progress.label}
      amount={progress.amount}
      note={progress.note}
    />
  );
}

/**
 * What the resident is told of an SP in the running semester: their
 * rejected clarifications, the box "Penetapan SP" with the cause and the
 * call, and "Anda menerima Surat Peringatan" for each SP received.
 * Nothing shows for a resident with none of them.
 */
export function OwnWarningBoxes({ warning }: { warning: OwnWarning }) {
  const { level } = warning.standing;
  const hasBoxes = level !== null || warning.letters.length > 0;
  return (
    <>
      <RejectedTable rows={warning.rejected} />
      {hasBoxes && (
        <div className={styles.boxes}>
          {level !== null && (
            <p className={styles.callBox}>
              <b>Penetapan SP {level}.</b> Dasar: {causeWords(warning.causes)}{" "}
              pada semester {warning.semesterTitle}.{" "}
              {callWords(warning.schedule)}
            </p>
          )}
          {warning.letters.map((letter) => (
            <p key={letter.level} className={styles.box}>
              Anda menerima <b>Surat Peringatan {letter.level}</b>{" "}
              {receivedWords(letter)}
            </p>
          ))}
        </div>
      )}
    </>
  );
}
