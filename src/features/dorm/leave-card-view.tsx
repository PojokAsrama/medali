import type { ReactNode } from "react";
import styles from "./leave.module.css";
import { LeaveAttachmentLink } from "./leave-attachment-link";
import {
  KindBadge,
  LateBadge,
  OutBadge,
  StatusBadge,
  TimelinessBadge,
} from "./leave-badges";
import type {
  ExtensionWords,
  LeaveCard,
  RecommendationWords,
} from "./leave-card";
import { coveredWords } from "./leave-cover";
import type { LeaveReviewer } from "./leave-ids";
import { REVIEWER_WORDS, timeLabels } from "./leave-words";

/** One fact of a card: its name over its value. */
export function Fact({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt>{title}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function coveredFact(card: LeaveCard): string {
  if (card.covered.length === 0) return "Tidak ada";
  const named = card.covered.map(coveredWords).join(", ");
  return `${named} (dianggap hadir bila disetujui)`;
}

const FRAMES: Record<LeaveReviewer, string | undefined> = {
  compliance: styles.recommendedCompliance,
  health: styles.recommendedHealth,
};

/** The card, in the frame of the recommendation that came first, if any. */
function frameOf(card: LeaveCard): string | undefined {
  const [first] = card.recommendations;
  if (first === undefined) return styles.card;
  return `${styles.card} ${FRAMES[first.reviewer]}`;
}

/** Who recommended it, when, and the note, such as Nadia · 14 Okt 2026, 10.00 · Lengkap. */
function recommendationWords(recommendation: RecommendationWords): string {
  const { by, at, note } = recommendation;
  const who = `${by} · ${at}`;
  return note === "" ? who : `${who} · ${note}`;
}

/** The time before and the new one, who, when and why. */
function extensionWords(extension: ExtensionWords): string {
  const { from, to, by, at, reason } = extension;
  return `${from} menjadi ${to} · ${by} · ${at} · ${reason}`;
}

function orDash(words: string): string {
  return words === "" ? "-" : words;
}

/**
 * One request as staff see it: the student and where they live, its
 * kind and status, or Di luar asrama while the resident is out, with
 * Terlambat when the return is late, the times with the length, Keperluan, and Tujuan and
 * Kontak or, for ITMK, the dorm activities it covers, and Lampiran, the
 * picture pressed to open it, when one was sent. Who decided it and
 * their note, who recommended it, in a frame coloured by the first of
 * them, each extension of the return time, the actual return with who recorded it, and any warning,
 * follow. `children` holds what the card offers below that.
 */
export function LeaveCardView({
  card,
  children,
}: {
  card: LeaveCard;
  children?: ReactNode;
}) {
  const labels = timeLabels(card.kind);
  const isSkipping = card.kind === "skip_activities";
  return (
    <li className={frameOf(card)}>
      <div className={styles.cardHead}>
        <div>
          <b>{card.name}</b>
          <p className={styles.quietLine}>
            {card.nim} · {card.room}
          </p>
        </div>
        <div className={styles.badges}>
          <KindBadge kind={card.kind} />
          {card.isOut ? <OutBadge /> : <StatusBadge status={card.status} />}
          {card.isLate && <LateBadge />}
        </div>
      </div>
      <dl className={styles.facts}>
        <Fact title={labels.start}>{card.start}</Fact>
        <Fact title={labels.end}>
          {card.end} ({card.length})
        </Fact>
        <Fact title="Keperluan">{card.purpose}</Fact>
        {isSkipping ? (
          <Fact title="Kegiatan asrama dalam rentang">{coveredFact(card)}</Fact>
        ) : (
          <Fact title="Tujuan dan kontak">
            {orDash(card.destination)} · {orDash(card.contact)}
          </Fact>
        )}
        {card.attachment && (
          <Fact title="Lampiran">
            <LeaveAttachmentLink
              leaveId={card.id}
              attachment={card.attachment}
            />
          </Fact>
        )}
        {card.attachmentRemoved && (
          <Fact title="Lampiran">{card.attachmentRemoved}</Fact>
        )}
        {card.recommendations.map((recommendation) => (
          <Fact
            key={recommendation.reviewer}
            title={`Direkomendasikan ${REVIEWER_WORDS[recommendation.reviewer]}`}
          >
            {recommendationWords(recommendation)}
          </Fact>
        ))}
        {card.decision && (
          <Fact title="Diverifikasi">
            {card.decision.by}
            {card.decision.note !== "" && ` · ${card.decision.note}`}
          </Fact>
        )}
        {card.extensions.map((extension) => (
          <Fact key={extension.id} title="Jam kembali diperpanjang">
            {extensionWords(extension)}
          </Fact>
        ))}
        {card.returned && (
          <Fact title="Kembali aktual">
            {card.returned.at}{" "}
            <TimelinessBadge timeliness={card.returned.timeliness} />
          </Fact>
        )}
      </dl>
      {card.returned?.recordedBy && (
        <p className={styles.quietLine}>
          Kembali dicatat {card.returned.recordedBy} (dicatat langsung).
        </p>
      )}
      {card.returned?.note && (
        <p className={styles.quietLine}>{card.returned.note}</p>
      )}
      {card.warnings.map((warning) => (
        <p key={warning} className={styles.warning}>
          {warning}
        </p>
      ))}
      {children}
    </li>
  );
}
