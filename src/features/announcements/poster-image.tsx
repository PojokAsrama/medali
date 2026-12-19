import styles from "./announcements.module.css";
import { pictureAddress } from "./poster-picture";
import type { Poster } from "./read-posters";

/** The picture of a poster, whole and never cut, or words where none is kept. */
export function PosterImage({
  poster,
  className,
  loading = "eager",
}: {
  poster: Poster;
  className: string | undefined;
  /** "lazy" only where the picture has its size before it is loaded. */
  loading?: "eager" | "lazy";
}) {
  if (!poster.hasPicture) {
    return <span className={styles.missing}>Gambar belum tersedia</span>;
  }
  return (
    // biome-ignore lint/performance/noImgElement: the picture is given only after the server has checked who asks, which the image optimiser of the server cannot pass.
    <img
      src={pictureAddress(poster.id, poster.version)}
      alt={`Poster ${poster.title}`}
      loading={loading}
      className={className}
    />
  );
}
