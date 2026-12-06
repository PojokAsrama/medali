import shared from "@/ui/data-screen.module.css";
import styles from "./cleaning.module.css";
import { CleaningProofButtons } from "./cleaning-proof-buttons";
import { ProofPhotos, ProofTimelinessBadge } from "./cleaning-proof-photos";
import { type ProofWindow, proofWindowAt } from "./cleaning-proof-rules";
import { ownRoomWords } from "./cleaning-rows";
import type { TodayDuty, TodayProofs } from "./cleaning-today-proof";

function placeOf(duty: TodayDuty): string {
  return duty.place ?? ownRoomWords(duty.roomNumber);
}

/** What is said in place of the buttons while sending is not open. */
const SHUT_WORDS: Record<Exclude<ProofWindow, "open">, string> = {
  not_open: "Kirim bukti pembersihan dibuka pukul 05.00 WIB.",
  closed: "Kirim bukti pembersihan sudah ditutup pukul 09.00 WIB.",
};

function DutyProofCard({
  duty,
  proofs,
  senderId,
  window,
}: {
  duty: TodayDuty;
  proofs: TodayProofs;
  senderId: string;
  window: ProofWindow;
}) {
  const isWaiting = duty.status === "scheduled";
  return (
    <div className={styles.proof}>
      <h3 className={styles.dormTitle}>
        {placeOf(duty)} <ProofTimelinessBadge proof={duty.proof} />
      </h3>
      <ProofPhotos proof={duty.proof} />
      {!isWaiting && (
        <p className={styles.note}>
          Tugas ini sudah dinilai BAM, jadi bukti tidak dapat dikirim lagi.
        </p>
      )}
      {isWaiting && window !== "open" && (
        <p className={styles.note}>{SHUT_WORDS[window]}</p>
      )}
      {isWaiting && window === "open" && (
        <CleaningProofButtons
          dutyId={duty.id}
          hasBefore={duty.proof.before !== null}
          residents={proofs.residents}
          senderId={senderId}
        />
      )}
    </div>
  );
}

/**
 * "Kirim bukti pembersihan" for a resident whose room has a duty today:
 * each duty with its photo before and photo after, whether it came on
 * time, and, from 05.00 to 09.00 WIB, the buttons that open the camera.
 * Any resident of the room may send; a new proof replaces the earlier
 * one until the duty is judged.
 */
export function CleaningProofPanel({
  proofs,
  senderId,
  now,
}: {
  proofs: TodayProofs;
  senderId: string;
  /** The moment the page is drawn, by the server's clock. */
  now: Date;
}) {
  const window = proofWindowAt(now);
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Kirim bukti pembersihan</h2>
      <p className={styles.sub}>
        Foto area sebelum dibersihkan, lalu foto area yang sama sesudah bersih,
        cukup areanya, tanpa orang; centang penghuni yang ikut. Penghuni mana
        pun dari kamar ini dapat mengirim; kiriman baru menggantikan yang lama
        sampai tugas dinilai BAM. Dibuka pukul 05.00 sampai 09.00 WIB; tepat
        waktu bila foto sesudah terkirim paling lambat pukul 06.00 WIB.
      </p>
      {proofs.duties.map((duty) => (
        <DutyProofCard
          key={duty.id}
          duty={duty}
          proofs={proofs}
          senderId={senderId}
          window={window}
        />
      ))}
    </section>
  );
}
