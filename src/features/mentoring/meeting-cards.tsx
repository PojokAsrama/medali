import Link from "next/link";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { toneBadge } from "@/ui/tone-badge";
import { countWords } from "./attendance-marks";
import { attendanceListAddress } from "./meetings-address";
import type { MeetingCard } from "./meetings-overview";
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
  // An account that only reads has nothing to open on an empty meeting.
  if (!mayFillIn && !isFilledIn) return null;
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

function CardLines({ card }: { card: MeetingCard }) {
  const { stored } = card;
  if (card.isPassedOn) {
    return <p className={styles.cardLine}>Dilanjutkan oleh pengasuh baru.</p>;
  }
  if (stored === null) {
    return <p className={styles.cardLine}>Daftar hadir belum diisi.</p>;
  }
  return (
    <>
      <p className={styles.cardLine}>
        {shownDay(stored.heldOn)} · {stored.topic}
      </p>
      <p className={styles.cardLine}>{countWords(stored.counts, " · ")}</p>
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
            {!card.isPassedOn && <StateBadge isHeld={card.stored !== null} />}
          </div>
          <CardLines card={card} />
          <CardAction
            card={card}
            groupId={groupId}
            mayFillIn={card.mayFillIn ?? mayFillIn}
          />
        </article>
      ))}
    </div>
  );
}
