import shared from "@/ui/data-screen.module.css";
import styles from "./cleaning.module.css";
import { CleaningProofButtons } from "./cleaning-proof-buttons";
import { ProofPhotos } from "./cleaning-proof-photos";
import { ownRoomWords } from "./cleaning-rows";
import type { TodayDuty, TodayProofs } from "./cleaning-today-proof";

function placeOf(duty: TodayDuty): string {
  return duty.place ?? ownRoomWords(duty.roomNumber);
}

function DutyProofCard({
  duty,
  proofs,
  senderId,
}: {
  duty: TodayDuty;
  proofs: TodayProofs;
  senderId: string;
}) {
  return (
    <div className={styles.proof}>
      <h3 className={styles.dormTitle}>{placeOf(duty)}</h3>
      <ProofPhotos proof={duty.proof} />
      {duty.status === "scheduled" ? (
        <CleaningProofButtons
          dutyId={duty.id}
          hasBefore={duty.proof.before !== null}
          residents={proofs.residents}
          senderId={senderId}
        />
      ) : (
        <p className={styles.note}>
          Tugas ini sudah dinilai BAM, jadi bukti tidak dapat dikirim lagi.
        </p>
      )}
    </div>
  );
}

/**
 * "Kirim bukti pembersihan" for a resident whose room has a duty today:
 * each duty with its photo before and selfie after, and the buttons that
 * open the camera. Any resident of the room may send; a new proof
 * replaces the earlier one until the duty is judged.
 */
export function CleaningProofPanel({
  proofs,
  senderId,
}: {
  proofs: TodayProofs;
  senderId: string;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Kirim bukti pembersihan</h2>
      <p className={styles.sub}>
        Foto tempat sebelum dibersihkan, lalu selfie sesudahnya bersama penghuni
        yang ikut. Penghuni mana pun dari kamar ini dapat mengirim; kiriman baru
        menggantikan yang lama sampai tugas dinilai BAM.
      </p>
      {proofs.duties.map((duty) => (
        <DutyProofCard
          key={duty.id}
          duty={duty}
          proofs={proofs}
          senderId={senderId}
        />
      ))}
    </section>
  );
}
