import { AutoSubmitForm } from "@/ui/auto-submit-form";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { ListPager } from "@/ui/list-pager";
import type { FollowUpCloser } from "./follow-up-note";
import { RemovableTable } from "./removable-table";
import { OPEN_FOLLOW_UPS, VIOLATIONS_ADDRESS } from "./violation-address";
import type { Announcement } from "./violation-announcement";
import { VIOLATIONS_PAGE_SIZE } from "./violation-ids";
import { AnnouncedTable, type ListReader } from "./violation-lists";
import styles from "./violations.module.css";

export const NOTHING_ANNOUNCED = "Belum ada pelanggaran yang diumumkan.";
export const NOTHING_OPEN = "Tidak ada tindak lanjut yang belum dilaksanakan.";

/** The follow-ups not carried out, as staff choose them in place of a day. */
export interface OpenFollowUps {
  count: number;
  /** Whether the panel shows them now. */
  isShown: boolean;
}

/** Where the parts of the address that are not the day are kept. */
function KeptFields({ keep }: { keep: [string, string][] }) {
  return keep.map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ));
}

/**
 * The violation days to choose from, each with how many it holds, and
 * for staff "Belum dilaksanakan" of any day.
 */
function DayChoice({
  announcement,
  open,
  keep,
}: {
  announcement: Announcement;
  open: OpenFollowUps | null;
  keep: [string, string][];
}) {
  const chosen = open?.isShown ? OPEN_FOLLOW_UPS : announcement.day;
  if (chosen === null) return null;
  const offersOpen = open !== null && (open.count > 0 || open.isShown);
  return (
    <AutoSubmitForm action={VIOLATIONS_ADDRESS}>
      <KeptFields keep={keep} />
      <select
        name="tgl"
        className={shared.input}
        aria-label="Tanggal"
        defaultValue={chosen}
      >
        {offersOpen && (
          <option value={OPEN_FOLLOW_UPS}>
            Belum dilaksanakan · {open.count} pelanggaran
          </option>
        )}
        {announcement.days.map((each) => (
          <option key={each.day} value={each.day}>
            {shownDay(each.day)} · {each.count} pelanggaran
          </option>
        ))}
      </select>
    </AutoSubmitForm>
  );
}

/**
 * "Pengumuman pelanggaran": the violations announced on one violation
 * day, chosen from every day that has any, 20 a page. `keep` holds the
 * other parts of the address, which a new day keeps. For staff who may
 * remove or clear violations, "Hapus (salah input)" on the rows of
 * `removableIds` and "Putihkan (advokasi diterima)" on `clearableIds`.
 */
export function AnnouncementPanel({
  announcement,
  now,
  reader,
  lede,
  keep,
  addressOfPage,
  removableIds = null,
  clearableIds = null,
  open = null,
  closer = null,
}: {
  announcement: Announcement;
  now: Date;
  reader: ListReader;
  lede: string;
  keep: [string, string][];
  addressOfPage: (page: number) => string;
  /** The rows the account may remove, or null for an account that removes none. */
  removableIds?: string[] | null;
  /** The rows the account may clear, or null for an account that clears none. */
  clearableIds?: string[] | null;
  /** The follow-ups not carried out, or null for a reader who does not see them. */
  open?: OpenFollowUps | null;
  /** The account as one that closes follow-ups, or null when it does not. */
  closer?: FollowUpCloser | null;
}) {
  const empty = open?.isShown ? NOTHING_OPEN : NOTHING_ANNOUNCED;
  return (
    <section className={shared.panel}>
      <div className={styles.panelHead}>
        <div>
          <h2 className={shared.heading}>Pengumuman pelanggaran</h2>
          <p className={styles.sub}>{lede}</p>
        </div>
        <DayChoice announcement={announcement} open={open} keep={keep} />
      </div>
      {removableIds !== null || clearableIds !== null ? (
        <RemovableTable
          rows={announcement.rows}
          removableIds={removableIds ?? []}
          clearableIds={clearableIds ?? []}
          now={now}
          empty={empty}
          closer={closer}
        />
      ) : announcement.rows.length === 0 ? (
        <p className={shared.empty}>{empty}</p>
      ) : (
        <AnnouncedTable
          rows={announcement.rows}
          now={now}
          reader={reader}
          withStudent
          closer={closer}
        />
      )}
      {announcement.matching > 0 && (
        <ListPager
          page={announcement.page}
          matching={announcement.matching}
          pageSize={VIOLATIONS_PAGE_SIZE}
          noun="pelanggaran"
          keepsPlace
          stepsOnOnePage={false}
          addressOf={addressOfPage}
        />
      )}
    </section>
  );
}
