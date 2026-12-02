import { shownMoment } from "@/ui/day";
import { removedFileWords } from "@/ui/removed-file";
import styles from "./cleaning.module.css";
import { cleaningPhotoAddress } from "./cleaning-photo";
import type { DutyProof, ProofPhoto } from "./cleaning-proof-store";
import leave from "./leave.module.css";
import { PhotoSide, type ShownPhoto } from "./report-photos";
import { NO_RETURN_PHOTO_HERE } from "./return-card";

function shownPhoto(photo: ProofPhoto | null, alt: string): ShownPhoto | null {
  if (photo === null) return null;
  return {
    address: photo.hasPhoto ? cleaningPhotoAddress(photo.id) : null,
    missing: removedFileWords(photo.fileRemovedAt) ?? NO_RETURN_PHOTO_HERE,
    sentAt: shownMoment(photo.sentAt),
    alt,
  };
}

/**
 * "Sebelum" and "Sesudah" side by side: the photo of the place before
 * and the selfie after, each with the sender's name and the time the
 * server received it over it, or "Belum kirim"; and under them who was
 * ticked on the selfie.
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
          photo={shownPhoto(after, "Selfie sesudah pembersihan")}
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
