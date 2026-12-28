import Link from "next/link";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { toneBadge } from "@/ui/tone-badge";
import { countMarks, countWords } from "./attendance-marks";
import { attendanceListAddress } from "./meetings-address";
import { isHeld, type MeetingCard } from "./meetings-overview";
import styles from "./mentoring.module.css";

/** What a card lets the account do with the list of its meeting, if anything. */
function CardAction({
  card,
  groupId,
  mayFillIn,
}: {
  card: MeetingCard;
  groupId: string;
  mayFillIn: boolean;
}) {
  if (card.isPassedOn) return null;
  const isFilledIn = card.stored !== null;
  const hasList = isHeld(card);
  // An account that only reads has nothing to open on an empty meeting.
  if (!mayFillIn && !hasList) return null;
  const address = attendanceListAddress(groupId, card.number);
  if (!mayFillIn) {
    return (
      <p className={styles.cardAction}>
        <Link href={address} className={shared.link}>
          Lihat daftar hadir
        </Link>
      </p>
    );
  }
  return (
    <p className={styles.cardAction}>
      <Link
        href={address}
        className={isFilledIn ? shared.quiet : shared.button}
      >
        {isFilledIn ? "Ubah daftar hadir" : "Isi daftar hadir"}
      </Link>
    </p>
  );
}

/**
 * What other mentors filled in for members, or still have to. A student
 * moved by hand brings no list to the group, so there one line says why
 * they are not on its own.
 */
function OthersLines({ card }: { card: MeetingCard }) {
  const { carried = [], waitingFor = [] } = card;
  const isMissing = card.isOthers || card.isPartlyOthers;
  if (isMissing && carried.length === 0 && waitingFor.length === 0) {
    return (
      <p className={styles.cardLine}>
        {card.isOthers ? "Semua" : "Sebagian"} anggota mengikuti pertemuan ini
        dengan pengasuh sebelumnya.
      </p>
    );
  }
  return (
    <>
      {carried.map(({ meeting, mentor, marks }) => (
        <p key={meeting.id} className={styles.cardLine}>
          Diisi {mentor}, {shownDay(meeting.heldOn)}:{" "}
          {countWords(countMarks(Object.values(marks)), " · ")}
        </p>
      ))}
      {waitingFor.map((mentor) => (
        <p key={mentor} className={styles.cardLine}>
          Menunggu daftar hadir dari {mentor}
        </p>
      ))}
    </>
  );
}

function CardLines({ card }: { card: MeetingCard }) {
  const { stored } = card;
  if (card.isPassedOn) {
    return <p className={styles.cardLine}>Dilanjutkan oleh pengasuh baru.</p>;
  }
  return (
    <>
      {stored === null && !card.isOthers && (
        <p className={styles.cardLine}>Daftar hadir belum diisi.</p>
      )}
      {stored !== null && (
        <>
          <p className={styles.cardLine}>
            {shownDay(stored.heldOn)} · {stored.topic}
          </p>
          <p className={styles.cardLine}>{countWords(stored.counts, " · ")}</p>
        </>
      )}
      <OthersLines card={card} />
    </>
  );
}

function StateBadge({ isHeld }: { isHeld: boolean }) {
  if (!isHeld) {
    return <span className={toneBadge("plain")}>Belum diisi</span>;
  }
  return <span className={toneBadge("good")}>Terlaksana</span>;
}

/** The cards "Pertemuan 1" to the last of one group in the running period. */
export function MeetingCards({
  cards,
  groupId,
  mayFillIn,
}: {
  cards: MeetingCard[];
  groupId: string;
  /** Whether the account may fill in the lists of this group. */
  mayFillIn: boolean;
}) {
  return (
    <div className={styles.cards}>
      {cards.map((card) => (
        <article key={card.number} className={styles.card}>
          <div className={styles.cardHead}>
            <h2 className={styles.cardTitle}>Pertemuan {card.number}</h2>
            {!card.isPassedOn && <StateBadge isHeld={isHeld(card)} />}
          </div>
          <CardLines card={card} />
          <CardAction
            card={card}
            groupId={groupId}
            mayFillIn={mayFillIn && !card.isOthers}
          />
        </article>
      ))}
    </div>
  );
}
