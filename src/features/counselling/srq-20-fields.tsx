import shared from "@/ui/data-screen.module.css";
import styles from "./counselling.module.css";
import {
  SRQ_HEADING,
  SRQ_INTRO,
  SRQ_NOTE_LABEL,
  SRQ_QUESTIONS,
  srqAnswerName,
} from "./srq-20";

/** The two answers of a question, none picked at first. */
function YesNo({ index }: { index: number }) {
  const name = srqAnswerName(index);
  return (
    <span className={shared.roles}>
      <label className={shared.role}>
        <input type="radio" name={name} required value="yes" />
        Ya
      </label>
      <label className={shared.role}>
        <input type="radio" name={name} required value="no" />
        Tidak
      </label>
    </span>
  );
}

/**
 * "Skrining Kondisimu (SRQ-20)" of "Daftar konseling sukarela": the
 * intro, the 20 questions each answered Ya or Tidak, and the Keterangan.
 */
export function SrqFields() {
  return (
    <fieldset className={`${styles.srq} ${styles.full}`}>
      <legend className={shared.sectionHeading}>{SRQ_HEADING}</legend>
      <p className={styles.sub}>{SRQ_INTRO}</p>
      <ol className={styles.srqList}>
        {SRQ_QUESTIONS.map((question, index) => (
          <li key={question} className={styles.srqQuestion}>
            <span>
              {index + 1}. {question}
            </span>
            <YesNo index={index} />
          </li>
        ))}
      </ol>
      <label className={shared.field}>
        {SRQ_NOTE_LABEL}
        <textarea name="srqNote" rows={4} required className={shared.input} />
      </label>
    </fieldset>
  );
}
