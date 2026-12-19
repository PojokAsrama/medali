"use client";

import { useRef, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { DialogBox } from "@/ui/dialog-box";
import styles from "./announcements.module.css";
import { CATEGORY_TITLES } from "./poster-ids";
import { PosterImage } from "./poster-image";
import type { Poster } from "./read-posters";

/** One poster whole, with its description, in a box over the page. */
function PosterDialog({
  poster,
  onClose,
}: {
  poster: Poster;
  onClose: () => void;
}) {
  return (
    <DialogBox label={poster.title} onClose={onClose}>
      <span className={shared.badge}>{CATEGORY_TITLES[poster.category]}</span>
      <h2 className={`${shared.heading} ${styles.title}`}>{poster.title}</h2>
      <PosterImage poster={poster} className={styles.whole} />
      {poster.description !== null && (
        <p className={styles.description}>{poster.description}</p>
      )}
    </DialogBox>
  );
}

/**
 * The posters running today, at the top of Profil saya: one at a time,
 * slid by hand or with the buttons, the newest first. A press on one
 * opens it whole. Nothing shows while no poster runs.
 */
export function RunningPosters({ posters }: { posters: readonly Poster[] }) {
  const slides = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);
  const [opened, setOpened] = useState<Poster | null>(null);
  if (posters.length === 0) return null;

  function follow() {
    const row = slides.current;
    if (row) setAt(Math.round(row.scrollLeft / row.clientWidth));
  }

  function slideTo(place: number) {
    const row = slides.current;
    if (row) row.scrollTo({ left: place * row.clientWidth });
  }

  return (
    <section className={shared.panel} aria-label="Pengumuman">
      <ul ref={slides} className={styles.slides} onScroll={follow}>
        {posters.map((poster) => (
          <li key={poster.id} className={styles.slide}>
            <button
              type="button"
              className={styles.poster}
              aria-haspopup="dialog"
              onClick={() => setOpened(poster)}
            >
              <PosterImage poster={poster} className={styles.picture} />
              <span className={styles.words}>
                <span className={shared.badge}>
                  {CATEGORY_TITLES[poster.category]}
                </span>
                <b className={styles.name}>{poster.title}</b>
                <span className={styles.hint}>Tekan untuk melihat poster</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {posters.length > 1 && (
        <div className={shared.pager}>
          <span aria-live="polite">
            Poster {at + 1} dari {posters.length}
          </span>
          <div className={shared.actions}>
            <button
              type="button"
              className={shared.quiet}
              disabled={at === 0}
              onClick={() => slideTo(at - 1)}
            >
              Sebelumnya
            </button>
            <button
              type="button"
              className={shared.quiet}
              disabled={at >= posters.length - 1}
              onClick={() => slideTo(at + 1)}
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}
      {opened !== null && (
        <PosterDialog poster={opened} onClose={() => setOpened(null)} />
      )}
    </section>
  );
}
