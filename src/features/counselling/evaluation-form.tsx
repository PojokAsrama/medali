"use client";

import { useId, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import styles from "./evaluation.module.css";
import {
  EVALUATION_SCALE,
  EVALUATION_STATEMENTS,
  EVALUATION_SUGGESTION_CHARS_MAX,
} from "./evaluation-statements";
import {
  SCALE_HIGH_END,
  SCALE_LOW_END,
  SEND_EVALUATION,
  SUGGESTION_LABEL,
} from "./evaluation-words";

/** The buttons 1 to 5 of one statement, between the words of their ends. */
function ScaleButtons({
  statement,
  chosen,
  disabled,
  onChoose,
}: {
  /** Counted from 1. */
  statement: number;
  chosen: number;
  disabled: boolean;
  onChoose: (score: number) => void;
}) {
  const name = `${useId()}-score`;
  return (
    <fieldset className={styles.scale} disabled={disabled}>
      <legend className={shared.hidden}>Pernyataan {statement}</legend>
      <span>{SCALE_LOW_END}</span>
      <span className={styles.scores}>
        {EVALUATION_SCALE.map((meaning, index) => {
          const score = index + 1;
          return (
            <label key={meaning} className={styles.score} title={meaning}>
              <input
                type="radio"
                name={name}
                value={score}
                className={shared.hidden}
                checked={chosen === score}
                onChange={() => onChoose(score)}
              />
              {score}
            </label>
          );
        })}
      </span>
      <span>{SCALE_HIGH_END}</span>
    </fieldset>
  );
}

/** No score yet for each statement. */
function noScores(): number[] {
  return EVALUATION_STATEMENTS.map(() => 0);
}

/**
 * The nine statements, each with its buttons 1 to 5, and "Saran/Masukan".
 */
export function EvaluationForm() {
  const [scores, setScores] = useState(noScores);
  const [suggestion, setSuggestion] = useState("");
  const isSending = false;

  function choose(index: number, score: number) {
    setScores(scores.map((before, at) => (at === index ? score : before)));
  }

  return (
    <>
      <ol className={styles.statements}>
        {EVALUATION_STATEMENTS.map((statement, index) => (
          <li key={statement} className={styles.statement}>
            <span>
              <b>{index + 1}.</b> {statement}
            </span>
            <ScaleButtons
              statement={index + 1}
              chosen={scores[index] ?? 0}
              disabled={isSending}
              onChoose={(score) => choose(index, score)}
            />
          </li>
        ))}
      </ol>
      <div className={styles.bottom}>
        <label className={shared.field}>
          {SUGGESTION_LABEL}
          <textarea
            className={shared.input}
            rows={4}
            required
            maxLength={EVALUATION_SUGGESTION_CHARS_MAX}
            value={suggestion}
            disabled={isSending}
            onChange={(event) => setSuggestion(event.target.value)}
          />
        </label>
        <div className={shared.actions}>
          <button type="button" className={shared.button} disabled={isSending}>
            {SEND_EVALUATION}
          </button>
        </div>
      </div>
    </>
  );
}
