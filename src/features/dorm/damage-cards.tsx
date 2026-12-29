import Link from "next/link";
import { DORM_NAMES } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import { DamageCardActions } from "./damage-card-actions";
import type { DamageCard, DamageList, DamagePhoto } from "./damage-list";
import {
  DAMAGE_ADDRESS,
  DAMAGE_LEVEL_WORDS,
  DAMAGE_STATUS_WORDS,
  placeWords,
} from "./damage-words";
import styles from "./leave.module.css";
import { PhotoSide } from "./report-photos";

const PHOTO_REMOVED = "Foto tidak tersimpan lagi.";

function shownPhoto(photo: DamagePhoto | null, alt: string) {
  if (photo === null) return null;
  return {
    address: photo.isKept ? `${DAMAGE_ADDRESS}/foto/${photo.id}` : null,
    missing: PHOTO_REMOVED,
    sentAt: photo.sentAt,
    alt,
  };
}

function Card({ card }: { card: DamageCard }) {
  const isOpen = card.status === "open";
  return (
    <article className={shared.card}>
      <div>
        <span
          className={`${shared.badge} ${isOpen ? shared.bad : shared.good}`}
        >
          {DAMAGE_STATUS_WORDS[card.status]}
        </span>
        <span className={`${shared.badge} ${shared.plain}`}>
          {DAMAGE_LEVEL_WORDS[card.level].name}
        </span>
        {card.isMine && (
          <span className={`${shared.badge} ${shared.warning}`}>
            Tugas Anda
          </span>
        )}
      </div>
      <b>{card.asset}</b>
      <span>{placeWords(card)}</span>
      <span className={shared.detail}>{DORM_NAMES[card.dorm]}</span>
      {card.damage && (
        <span className={shared.detail}>
          Dilaporkan {card.damage.name}, {card.damage.sentAt}
        </span>
      )}
      {isOpen && (
        <span className={shared.detail}>
          Penanggung jawab:{" "}
          {card.responsible.join(", ") || "belum ada BAM - Aset & Logistik"}
        </span>
      )}
      {card.note && <span className={shared.detail}>{card.note}</span>}
      <details>
        <summary>Lihat foto</summary>
        <div className={styles.photoPair}>
          <PhotoSide
            title="Kerusakan"
            photo={shownPhoto(card.damage, "Foto kerusakan")}
            name={card.damage?.name ?? ""}
            none={PHOTO_REMOVED}
          />
          <PhotoSide
            title="Perbaikan"
            photo={shownPhoto(card.repair, "Foto perbaikan")}
            name={card.repair?.name ?? ""}
            none="Belum diperbaiki"
          />
        </div>
      </details>
      {(card.canRepair || card.canCancel) && (
        <DamageCardActions
          reportId={card.id}
          canRepair={card.canRepair}
          canCancel={card.canCancel}
        />
      )}
    </article>
  );
}

const pageAddress = (page: number) => `${DAMAGE_ADDRESS}?hal=${page}`;

/** "Daftar kerusakan": one card for each report, a page at a time. */
export function DamageCards({ list }: { list: DamageList }) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Daftar kerusakan</h2>
      {list.cards.length === 0 && (
        <p className={shared.empty}>Belum ada laporan kerusakan.</p>
      )}
      {list.cards.map((card) => (
        <Card key={card.id} card={card} />
      ))}
      <div className={shared.pager}>
        {list.page > 1 && (
          <Link href={pageAddress(list.page - 1)}>Sebelumnya</Link>
        )}
        {list.hasMore && (
          <Link href={pageAddress(list.page + 1)}>Berikutnya</Link>
        )}
      </div>
    </section>
  );
}
