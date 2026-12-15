"use client";

import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import styles from "./evaluation.module.css";
import { EvaluationForm } from "./evaluation-form";
import { EVALUATION_TITLE } from "./evaluation-statements";
import {
  EVALUATION_THANKS,
  evaluatedSessionWords,
  LOW_SCORE_LINE,
  SCALE_KEY_LINES,
  SCALE_KEY_TITLE,
} from "./evaluation-words";
import type { AskedEvaluation } from "./own-evaluation";

const THANKED = { error: null, done: EVALUATION_THANKS };

/**
 * "Evaluasi Penyelenggaraan Konseling" on Profil saya, for the oldest
 * session of the student not yet evaluated: the scale, the nine
 * statements and "Saran/Masukan". Once one is sent, the thanks shows and
 * the form moves on to the next session waiting, or goes away when none
 * is left. Nothing while no session waits.
 */
export function OwnEvaluationCard({
  asked,
  thanked = false,
}: {
  asked: AskedEvaluation | null;
  /** Whether an evaluation was just sent: drawn once with the thanks. */
  thanked?: boolean;
}) {
  const [isThanked, setThanked] = useState(thanked);
  const thanks = isThanked && <FormMessage state={THANKED} />;
  if (asked === null) {
    if (!isThanked) return null;
    return (
      <section className={shared.panel}>
        <h2 className={shared.heading}>{EVALUATION_TITLE}</h2>
        {thanks}
      </section>
    );
  }
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>{EVALUATION_TITLE}</h2>
      {thanks}
      <p className={styles.sub}>{evaluatedSessionWords(asked.day)}</p>
      <p className={styles.sub}>{SCALE_KEY_TITLE}</p>
      <ul className={styles.key}>
        {SCALE_KEY_LINES.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className={styles.sub}>{LOW_SCORE_LINE}</p>
      {/* Made anew for each session, so its fields start empty. */}
      <EvaluationForm
        key={asked.sessionId}
        sessionId={asked.sessionId}
        onSent={() => setThanked(true)}
      />
    </section>
  );
}
