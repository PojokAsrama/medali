"use client";

import shared from "@/ui/data-screen.module.css";
import styles from "./evaluation.module.css";
import { EvaluationForm } from "./evaluation-form";
import { EVALUATION_TITLE } from "./evaluation-statements";
import {
  evaluatedSessionWords,
  LOW_SCORE_LINE,
  SCALE_KEY_LINES,
  SCALE_KEY_TITLE,
} from "./evaluation-words";
import type { AskedEvaluation } from "./own-evaluation";

/**
 * "Evaluasi Penyelenggaraan Konseling" on Profil saya, for the oldest
 * session of the student not yet evaluated: the scale, the nine
 * statements and "Saran/Masukan". Nothing while no session waits.
 */
export function OwnEvaluationCard({
  asked,
}: {
  asked: AskedEvaluation | null;
}) {
  if (asked === null) return null;
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>{EVALUATION_TITLE}</h2>
      <p className={styles.sub}>{evaluatedSessionWords(asked.day)}</p>
      <p className={styles.sub}>{SCALE_KEY_TITLE}</p>
      <ul className={styles.key}>
        {SCALE_KEY_LINES.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className={styles.sub}>{LOW_SCORE_LINE}</p>
      {/* Made anew for each session, so its fields start empty. */}
      <EvaluationForm key={asked.sessionId} />
    </section>
  );
}
