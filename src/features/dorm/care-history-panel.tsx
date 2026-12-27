import type { HealthNote } from "@/health-notes/health-ids";
import {
  ILLNESS_WORDS,
  NOTE_MISSING,
  noteText,
} from "@/health-notes/health-words";
import { AutoSubmitForm } from "@/ui/auto-submit-form";
import shared from "@/ui/data-screen.module.css";
import { shownDay, shownMoment } from "@/ui/day";
import { ListPager } from "@/ui/list-pager";
import {
  CARE_PAGE_SIZE,
  type CareHistory,
  type CareStay,
} from "./care-history";
import {
  CARE_PLACE_WORDS,
  CARE_PLACES,
  type CareHistoryParams,
  careHistoryAddress,
  PLACE_CHOICES,
} from "./care-history-address";
import styles from "./dorm-health.module.css";
import { type AddressParts, DORM_HEALTH_ADDRESS } from "./dorm-health-address";
import { dormStatusWords } from "./dorm-health-status-words";
import { KeptParts } from "./kept-parts";

export const STILL_CARED_FOR = "Masih dirawat";
export const NO_STAY = "Tidak ada riwayat perawatan pada filter ini.";

function FilterRow({ params }: { params: CareHistoryParams }) {
  return (
    <div className={shared.filters}>
      <input
        name="carirawat"
        className={shared.input}
        placeholder="Cari nama atau NIM"
        defaultValue={params.query}
        aria-label="Cari nama atau NIM di riwayat perawatan"
      />
      <select
        name="tempat"
        className={shared.input}
        defaultValue={params.place === "all" ? "" : PLACE_CHOICES[params.place]}
        aria-label="Tempat perawatan"
      >
        <option value="">Semua tempat</option>
        {CARE_PLACES.map((place) => (
          <option key={place} value={PLACE_CHOICES[place]}>
            {CARE_PLACE_WORDS[place]}
          </option>
        ))}
      </select>
      <button type="submit" className={shared.quiet}>
        Cari
      </button>
    </div>
  );
}

function NoteCell({ note }: { note: HealthNote | null }) {
  if (note === null) {
    return <span className={shared.emptyCell}>{NOTE_MISSING}</span>;
  }
  return (
    <>
      {note.illnesses.map(({ illness }) => (
        <span key={illness} className={shared.badge}>
          {ILLNESS_WORDS[illness]}
        </span>
      ))}
      <small className={shared.detail}>{noteText(note)}</small>
      <small className={shared.detail}>
        Catatan {shownDay(note.examinedOn)}
      </small>
    </>
  );
}

function StayRow({ stay }: { stay: CareStay }) {
  return (
    <tr>
      <td className={shared.rowHeading} data-title="Mahasiswa">
        <b className={shared.typed}>{stay.name}</b>
        <small className={shared.detail}>{stay.nim}</small>
      </td>
      <td data-title="Tempat">{dormStatusWords(stay.status, stay.room)}</td>
      <td data-title="Mulai">{shownMoment(stay.startedAt)}</td>
      <td data-title="Selesai">
        {stay.endedAt === null ? STILL_CARED_FOR : shownMoment(stay.endedAt)}
      </td>
      <td data-title="Riwayat penyakit dan catatan">
        <NoteCell note={stay.note} />
      </td>
    </tr>
  );
}

/**
 * "Riwayat perawatan": the search, the filter by place and one page of
 * the stays, the newest first. On a phone each stay is a card. `keep`
 * holds the parts of the address of the list above.
 */
export function CareHistoryPanel({
  history,
  params,
  keep = [],
}: {
  history: CareHistory;
  params: CareHistoryParams;
  keep?: AddressParts;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Riwayat perawatan</h2>
      <p className={styles.sub}>
        Di mana penghuni dirawat, dari kapan sampai kapan, juga yang sudah
        Sembuh. Status yang diganti dalam 10 menit dianggap salah pilih dan
        tidak tampil.
      </p>
      <AutoSubmitForm
        key={careHistoryAddress(params)}
        action={DORM_HEALTH_ADDRESS}
        keepsPlace
      >
        <KeptParts keep={keep} />
        <FilterRow params={params} />
      </AutoSubmitForm>
      {history.matching === 0 ? (
        <p className={shared.empty}>{NO_STAY}</p>
      ) : (
        <>
          <div className={shared.tableWrap}>
            <table className={`${shared.table} ${shared.stacked}`}>
              <thead>
                <tr>
                  <th>Mahasiswa</th>
                  <th>Tempat</th>
                  <th>Mulai</th>
                  <th>Selesai</th>
                  <th>Riwayat penyakit dan catatan</th>
                </tr>
              </thead>
              <tbody>
                {history.rows.map((stay) => (
                  <StayRow key={stay.id} stay={stay} />
                ))}
              </tbody>
            </table>
          </div>
          <ListPager
            page={history.page}
            matching={history.matching}
            pageSize={CARE_PAGE_SIZE}
            noun="perawatan"
            keepsPlace
            addressOf={(page) => careHistoryAddress({ ...params, page }, keep)}
          />
        </>
      )}
    </section>
  );
}
