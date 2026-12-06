import { shownMoment } from "@/ui/day";
import { removedFileWords } from "@/ui/removed-file";
import { toneBadge } from "@/ui/tone-badge";
import styles from "./cleaning.module.css";
import type { DutyProof, ProofPhoto } from "./cleaning-photo";
import { cleaningPhotoAddress } from "./cleaning-photo";
import type { ProofHours } from "./cleaning-proof-hours";
import { proofTimeliness, TIMELINESS_WORDS } from "./cleaning-proof-rules";
import leave from "./leave.module.css";
import { PhotoSide, type ShownPhoto } from "./report-photos";
import { NO_RETURN_PHOTO_HERE } from "./return-card";

/** Said where a photo was sent by a student the reader may not see. */
const NOT_OPENED_HERE = "Terkirim, foto tidak dapat dibuka.";

function missingWords(photo: ProofPhoto): string {
  if (!photo.isVisible) return NOT_OPENED_HERE;
  return removedFileWords(photo.fileRemovedAt) ?? NO_RETURN_PHOTO_HERE;
}

function shownPhoto(photo: ProofPhoto | null, alt: string): ShownPhoto | null {
  if (photo === null) return null;
  return {
    address: photo.hasPhoto ? cleaningPhotoAddress(photo.id) : null,
    missing: missingWords(photo),
    sentAt: shownMoment(photo.sentAt),
    alt,
  };
}

/**
 * Whether the proof of a duty came on time, by its photo after and the
 * hours of its dorm on its day: "Terkirim · tepat waktu" up to batas
 * tepat waktu, "Terkirim · terlambat" later; nothing while no photo after
 * was sent.
 */
export function ProofTimelinessBadge({
  proof,
  hours,
}: {
  proof: DutyProof;
  hours: ProofHours;
}) {
  if (proof.after === null) return null;
  const timeliness = proofTimeliness(proof.after.sentAt, hours);
  const tone = timeliness === "on_time" ? "good" : "warning";
  return (
    <span className={toneBadge(tone)}>{TIMELINESS_WORDS[timeliness]}</span>
  );
}

/**
 * "Sebelum" and "Sesudah" side by side: the photo of the place before
 * and the photo after, each with the sender's name and the time the
 * server received it over it, or "Belum kirim"; and under them who was
 * ticked on the photo after.
 */
export function ProofPhotos({ proof }: { proof: DutyProof }) {
  const { before, after } = proof;
  return (
    <div>
      <div className={leave.photoPair}>
        <PhotoSide
          title="Sebelum"
          photo={shownPhoto(before, "Foto sebelum pembersihan")}
          name={before?.senderName ?? ""}
          none="Belum kirim"
        />
        <PhotoSide
          title="Sesudah"
          photo={shownPhoto(after, "Foto sesudah pembersihan")}
          name={after?.senderName ?? ""}
          none="Belum kirim"
        />
      </div>
      {after !== null && (
        <small className={styles.ticked}>
          Ikut membersihkan:{" "}
          {after.ticked.length > 0 ? after.ticked.join(", ") : "-"}
        </small>
      )}
    </div>
  );
}
