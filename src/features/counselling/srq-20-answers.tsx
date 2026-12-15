import type { Parsed } from "@/parsed";
import { FormMessage } from "@/ui/form-message";
import styles from "./counselling.module.css";
import {
  SRQ_HEADING,
  SRQ_NOTE_LABEL,
  SRQ_QUESTIONS,
  type SrqScreeningView,
} from "./srq-20";

/**
 * "Skrining Kondisimu (SRQ-20)" of the student opened with "Buka", read
 * only: each question with the student's Ya or Tidak, and the
 * Keterangan. Nothing for a student without a screening.
 */
export function SrqAnswers({
  screening,
}: {
  screening: Parsed<SrqScreeningView | null>;
}) {
  if (!screening.ok) {
    return <FormMessage state={{ error: screening.error, done: null }} />;
  }
  if (screening.value === null) return null;
  const { answers, note } = screening.value;
  return (
    <section className={styles.stack}>
      <h3 className={styles.subHeading}>{SRQ_HEADING}</h3>
      <ol className={styles.srqList}>
        {SRQ_QUESTIONS.map((question, index) => (
          <li key={question} className={styles.srqQuestion}>
            <span>
              {index + 1}. {question}
            </span>
            <b>{answers[index] ? "Ya" : "Tidak"}</b>
          </li>
        ))}
      </ol>
      <dl className={styles.facts}>
        <div className={styles.full}>
          <dt>{SRQ_NOTE_LABEL}</dt>
          <dd className={styles.notes}>{note}</dd>
        </div>
      </dl>
    </section>
  );
}
