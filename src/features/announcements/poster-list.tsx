import type { BadgeTone } from "@/ui/badge-tone";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { ListPager } from "@/ui/list-pager";
import { ToneBadge } from "@/ui/tone-badge";
import styles from "./announcements.module.css";
import { posterPageAddress } from "./poster-address";
import { type AudienceChoices, audienceWords } from "./poster-audience";
import { type PosterStatus, posterStatus } from "./poster-days";
import { CATEGORY_TITLES } from "./poster-ids";
import { PosterImage } from "./poster-image";
import { PosterRowActions } from "./poster-row-actions";
import type { Poster, PosterPage } from "./read-posters";

const STATUS_WORDS: Record<PosterStatus, string> = {
  running: "Tayang",
  upcoming: "Terjadwal",
  over: "Selesai",
};

const STATUS_TONES: Record<PosterStatus, BadgeTone> = {
  running: "good",
  upcoming: "warning",
  over: "plain",
};

function PosterRow({
  poster,
  today,
  choices,
}: {
  poster: Poster;
  today: string;
  choices: AudienceChoices;
}) {
  const status = posterStatus(poster, today);
  return (
    <tr>
      <td className={shared.rowHeading} data-title="Poster">
        <div className={styles.named}>
          <PosterImage
            poster={poster}
            className={styles.thumb}
            loading="lazy"
          />
          <b className={shared.typed}>{poster.title}</b>
        </div>
      </td>
      <td data-title="Kategori">{CATEGORY_TITLES[poster.category]}</td>
      <td data-title="Sasaran">{audienceWords(poster, choices.programs)}</td>
      <td data-title="Masa tayang">
        {shownDay(poster.startsOn)} – {shownDay(poster.endsOn)}
      </td>
      <td data-title="Status">
        <ToneBadge tone={STATUS_TONES[status]}>
          {STATUS_WORDS[status]}
        </ToneBadge>
      </td>
      <td>
        <PosterRowActions poster={poster} choices={choices} />
      </td>
    </tr>
  );
}

/** "Daftar poster": every poster, the newest first, with where it stands. */
export function PosterList({
  list,
  today,
  choices,
}: {
  list: PosterPage;
  today: string;
  choices: AudienceChoices;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Daftar poster</h2>
      {list.matching === 0 ? (
        <p className={shared.empty}>Belum ada poster.</p>
      ) : (
        <>
          <div className={shared.tableWrap}>
            <table className={`${shared.table} ${shared.stacked}`}>
              <thead>
                <tr>
                  <th>Poster</th>
                  <th>Kategori</th>
                  <th>Sasaran</th>
                  <th>Masa tayang</th>
                  <th>Status</th>
                  <th>
                    <span className={shared.hidden}>Tindakan</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.posters.map((poster) => (
                  <PosterRow
                    key={poster.id}
                    poster={poster}
                    today={today}
                    choices={choices}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <ListPager
            page={list.page}
            matching={list.matching}
            noun="poster"
            stepsOnOnePage={false}
            addressOf={posterPageAddress}
          />
        </>
      )}
    </section>
  );
}
