import shared from "@/ui/data-screen.module.css";
import styles from "./evaluation.module.css";
import type { EvaluationRecap } from "./evaluation-recap";
import { RecapSemesterPick } from "./evaluation-recap-pick";
import type { StatementRecap } from "./evaluation-recap-rules";
import {
  evaluationCountWords,
  RECAP_TITLE,
  RECAP_TOO_FEW,
  shownScoreAverage,
} from "./evaluation-recap-words";
import {
  EVALUATION_SCALE,
  EVALUATION_STATEMENTS,
} from "./evaluation-statements";
import { SUGGESTION_LABEL } from "./evaluation-words";

function StatementTable({ statements }: { statements: StatementRecap[] }) {
  return (
    <div className={shared.tableWrap}>
      <table className={shared.table}>
        <thead>
          <tr>
            <th>No</th>
            <th>Pernyataan</th>
            <th>Rata-rata</th>
            {EVALUATION_SCALE.map((meaning, index) => (
              <th key={meaning} title={meaning}>
                {index + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {EVALUATION_STATEMENTS.map((statement, index) => {
            const recap = statements[index];
            if (!recap) return null;
            return (
              <tr key={statement}>
                <td>{index + 1}</td>
                <td>{statement}</td>
                <td>{shownScoreAverage(recap.average)}</td>
                {EVALUATION_SCALE.map((meaning, score) => (
                  <td key={meaning}>{recap.counts[score] ?? 0}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * "Rekap Evaluasi Konseling" on Konseling: for the semester and the
 * Konselor picked, the number of evaluations, each statement's average
 * and how many answered 1 to 5, and Saran/Masukan. While they have fewer
 * than 3, only the line that says when the recap shows. Never a student
 * name, NIM or session day; Konselor are named only to pick them.
 */
export function EvaluationRecapPanel({ recap }: { recap: EvaluationRecap }) {
  const { semester, shown } = recap;
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>{RECAP_TITLE}</h2>
      {semester !== null && (
        <RecapSemesterPick
          semesters={recap.semesters}
          shown={semester.id}
          counsellors={recap.counsellors}
          counsellor={recap.counsellor?.id ?? null}
        />
      )}
      {shown === null ? (
        <p className={styles.sub}>{RECAP_TOO_FEW}</p>
      ) : (
        <>
          <p className={styles.sub}>{evaluationCountWords(recap.count)}</p>
          <StatementTable statements={shown.statements} />
          <h3 className={shared.sectionHeading}>{SUGGESTION_LABEL}</h3>
          <ul className={styles.suggestions}>
            {shown.suggestions.map((suggestion, place) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: two students may write the same words, so their place is all that tells them apart.
              <li key={place}>{suggestion}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
