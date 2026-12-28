import { PhotoStamp } from "@/ui/photo-stamp";
import styles from "./leave.module.css";
import type { LeaveCard } from "./leave-card";
import {
  departurePhotoAddress,
  NO_RETURN_PHOTO_HERE,
  returnPhotoAddress,
} from "./return-card";

/** One photo as a side of the card shows it, or why there is none. */
export interface ShownPhoto {
  /** The address it is shown from, or null when none is kept here. */
  address: string | null;
  /** Said in its place when none is kept here. */
  missing: string;
  /** When the server received the report. */
  sentAt: string;
  alt: string;
}

/** Whether a photo of the card is kept and may be shown. */
function isKept(card: LeaveCard, report: { hasPhoto: boolean }): boolean {
  return report.hasPhoto && card.photosRemoved === null;
}

function departurePhoto(card: LeaveCard): ShownPhoto | null {
  const { departure } = card;
  if (departure === null) return null;
  return {
    address: isKept(card, departure)
      ? departurePhotoAddress(departure.id)
      : null,
    missing: card.photosRemoved ?? NO_RETURN_PHOTO_HERE,
    sentAt: departure.sentAt,
    alt: "Foto lapor keluar",
  };
}

function returnPhoto(card: LeaveCard): ShownPhoto | null {
  const { report } = card;
  if (report === null) return null;
  return {
    address: isKept(card, report) ? returnPhotoAddress(report.id) : null,
    missing: card.photosRemoved ?? report.removed ?? NO_RETURN_PHOTO_HERE,
    sentAt: report.sentAt,
    alt: "Foto lapor kembali",
  };
}

/**
 * One side: its title over the photo, which opens whole in a new tab,
 * with the resident's name and the server's time of the report over it,
 * or what is said while there is no report.
 */
export function PhotoSide({
  title,
  photo,
  name,
  none,
}: {
  title: string;
  photo: ShownPhoto | null;
  name: string;
  none: string;
}) {
  return (
    <div className={styles.photoSide}>
      <b className={styles.photoLabel}>{title}</b>
      {photo === null ? (
        <p className={styles.noReportPhoto}>{none}</p>
      ) : (
        <figure className={styles.photoFrame}>
          {photo.address === null ? (
            <p className={styles.noReportPhoto}>{photo.missing}</p>
          ) : (
            <a href={photo.address} target="_blank" rel="noopener">
              {/* biome-ignore lint/performance/noImgElement: the picture is private and is given only after the server has checked who asks, which the image optimiser of the server cannot pass. */}
              <img
                src={photo.address}
                alt={photo.alt}
                className={styles.reportPhoto}
                loading="lazy"
              />
            </a>
          )}
          <PhotoStamp
            name={name}
            time={photo.sentAt}
            className={styles.photoStamp}
          />
        </figure>
      )}
    </div>
  );
}

/**
 * "Keluar" and "Masuk" side by side on the card of Izin pesiar or Izin
 * khusus: the photo of leaving the dorm and of the latest return, each
 * with the resident's name and the time the server received it over it,
 * or "Belum lapor keluar" and "Belum lapor kembali".
 */
export function ReportPhotos({ card }: { card: LeaveCard }) {
  return (
    <div className={styles.photoPair}>
      <PhotoSide
        title="Keluar"
        photo={departurePhoto(card)}
        name={card.name}
        none="Belum lapor keluar"
      />
      <PhotoSide
        title="Masuk"
        photo={returnPhoto(card)}
        name={card.name}
        none="Belum lapor kembali"
      />
    </div>
  );
}
