import Link from "next/link";
import { BamProfilePreview } from "@/features/dorm-look/bam-profile-preview";
import { PageHead } from "@/ui/page-head";
import styles from "./dorm-home.module.css";
import { DormPartIcon } from "./dorm-part-icon";

/** What each part of Asrama is for, by its address. */
const PART_NOTES: Partial<Record<string, string>> = {
  kegiatan: "Jadwal harian dan mingguan",
  izin: "Ajukan izin, pantau statusnya",
  kaping: "Jadwal in-charge Anda",
  bersih: "Tugas dan skor kamar Anda",
  pel: "Catatan, poin, dan advokasi",
  rusak: "Laporkan dan pantau perbaikan",
};

/** The first screen of Asrama for a student: the preview of the BAM profile web, then a card for each part. */
export function DormHome({
  tabs,
  room,
  inCharge,
}: {
  tabs: readonly { path: string; title: string }[];
  /** Where the student lives. */
  room: string | null;
  /** The names of the Kaping in charge today in that dorm. */
  inCharge: readonly string[];
}) {
  return (
    <>
      <PageHead title="Asrama">{room}</PageHead>
      {inCharge.length > 0 && (
        <p className={styles.inCharge}>
          Kaping in-charge hari ini: <b>{inCharge.join(", ")}</b>
        </p>
      )}
      <BamProfilePreview />
      <nav className={styles.parts} aria-label="Bagian Asrama">
        {tabs.map((tab) => (
          <Link
            key={tab.path}
            href={`/asrama/${tab.path}`}
            className={styles.part}
          >
            <DormPartIcon part={tab.path} />
            <span className={styles.name}>{tab.title}</span>
            <span className={styles.note}>{PART_NOTES[tab.path]}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
