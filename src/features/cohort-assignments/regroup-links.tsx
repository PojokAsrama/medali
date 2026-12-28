import Link from "next/link";
import { stageName } from "@/academic-periods/stages";
import shared from "@/ui/data-screen.module.css";
import { stageAddress } from "./assignment-address";
import { STATUS_TITLES } from "./assignment-steps";
import styles from "./cohort-assignments.module.css";
import { type RegroupRound, roundToPrepare } from "./regroup-rounds";

/** What a regrouping is called, such as "Perombakan ke-1". */
export function roundTitle(round: number): string {
  return `Perombakan ke-${round}`;
}

/**
 * "Perombakan kelompok" of a Tahapan: "Rombak kelompok" for an account
 * that prepares, and each regrouping of the period with its status. Not
 * shown where there is nothing to open.
 */
export function RegroupLinks({
  stage,
  rounds,
  mayStart,
}: {
  stage: number;
  rounds: RegroupRound[];
  /** Whether the account prepares and the Tahapan has groups in force. */
  mayStart: boolean;
}) {
  if (rounds.length === 0 && !mayStart) return null;
  return (
    <section className={shared.panel}>
      <div className={styles.panelHead}>
        <div>
          <h2 className={shared.heading}>
            Perombakan kelompok tahap {stageName(stage)}
          </h2>
          <p className={styles.sub}>
            Menyusun ulang kelompok yang sedang berjalan beserta pengasuhnya, di
            tengah semester.
          </p>
        </div>
        {mayStart && (
          <Link
            href={stageAddress(stage, null, roundToPrepare(rounds))}
            className={shared.quiet}
          >
            Rombak kelompok
          </Link>
        )}
      </div>
      {rounds.length > 0 && (
        <ul className={styles.members}>
          {rounds.map(({ round, status }) => (
            <li key={round} className={styles.member}>
              <Link
                href={stageAddress(stage, null, round)}
                className={shared.link}
              >
                {roundTitle(round)}
              </Link>
              <span className={shared.badge}>{STATUS_TITLES[status]}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
