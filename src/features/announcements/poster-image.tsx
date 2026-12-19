import styles from "./announcements.module.css";
import { pictureAddress } from "./poster-picture";
import type { Poster } from "./read-posters";

/** The picture of a poster, whole and never cut, or words where none is kept. */
export function PosterImage({
  poster,
  className,
}: {
  poster: Poster;
  className: string | undefined;
}) {
  if (!poster.hasPicture) {
    return <span className={styles.missing}>Gambar belum tersedia</span>;
  }
  return (
    // biome-ignore lint/performance/noImgElement: the picture is given only after the server has checked who asks, which the image optimiser of the server cannot pass.
    <img
      src={pictureAddress(poster.id, poster.version)}
      alt={`Poster ${poster.title}`}
      loading="lazy"
      className={className}
    />
  );
}
