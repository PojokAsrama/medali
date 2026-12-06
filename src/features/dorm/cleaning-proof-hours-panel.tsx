import { DORM_NAMES } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import { dayWords } from "./activity-words";
import styles from "./cleaning.module.css";
import { proofHoursSummary } from "./cleaning-proof-hours";
import { ProofHoursForm } from "./cleaning-proof-hours-form";
import type { DormProofHours } from "./cleaning-proof-hours-store";

function DormHours({ hours }: { hours: DormProofHours }) {
  const latest = hours.upcoming.at(-1) ?? hours.current;
  return (
    <div className={styles.proof}>
      <h3 className={styles.dormTitle}>{DORM_NAMES[hours.dorm]}</h3>
      <p className={styles.note}>
        Hari ini: {proofHoursSummary(hours.current)}.
      </p>
      {hours.upcoming.map((next) => (
        <p key={next.startsOn} className={styles.note}>
          Mulai {dayWords(next.startsOn)}: {proofHoursSummary(next)}.
        </p>
      ))}
      <ProofHoursForm dorm={hours.dorm} start={latest} />
    </div>
  );
}

/**
 * "Jam kirim bukti" for BAM - BPHK and BAM - Kabid Sisfo: the hours each
 * dorm shown takes today and those set to come, with a form to set them
 * from the next day on.
 */
export function ProofHoursPanel({ dorms }: { dorms: DormProofHours[] }) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Jam kirim bukti</h2>
      <p className={styles.sub}>
        Jam penghuni dapat mengirim bukti pembersihan di tiap asrama. Perubahan
        berlaku mulai besok, sehingga tugas hari ini tetap memakai jam saat
        dimulai.
      </p>
      {dorms.map((hours) => (
        <DormHours key={hours.dorm} hours={hours} />
      ))}
    </section>
  );
}
