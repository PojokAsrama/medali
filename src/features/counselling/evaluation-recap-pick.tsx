"use client";

import { useRouter } from "next/navigation";
import shared from "@/ui/data-screen.module.css";
import styles from "./evaluation.module.css";
import type { CounsellorChoice, SemesterChoice } from "./evaluation-recap";
import { evaluationRecapAddress } from "./evaluation-recap-address";
import { ALL_COUNSELLORS } from "./evaluation-recap-words";

/**
 * The semester and the Konselor of the recap, kept in the address of the
 * page. Another semester keeps the Konselor asked for; the page shows all
 * Konselor when that one has nothing in it. "Konselor" shows only when
 * there is one to pick besides "Semua konselor".
 */
export function RecapSemesterPick({
  semesters,
  shown,
  counsellors,
  counsellor,
}: {
  semesters: SemesterChoice[];
  /** The semester the recap shows. */
  shown: string;
  counsellors: CounsellorChoice[];
  /** The Konselor the recap shows; null for "Semua konselor". */
  counsellor: string | null;
}) {
  const router = useRouter();
  function go(periodId: string, counsellorId: string | null) {
    router.push(evaluationRecapAddress(periodId, counsellorId), {
      scroll: false,
    });
  }
  return (
    <div className={`${shared.filters} ${styles.picks}`}>
      <select
        className={shared.input}
        aria-label="Semester"
        value={shown}
        onChange={(event) => go(event.target.value, counsellor)}
      >
        {semesters.map((each) => (
          <option key={each.id} value={each.id}>
            {each.title}
          </option>
        ))}
      </select>
      {counsellors.length > 0 && (
        <select
          className={shared.input}
          aria-label="Konselor"
          value={counsellor ?? ""}
          onChange={(event) => go(shown, event.target.value || null)}
        >
          <option value="">{ALL_COUNSELLORS}</option>
          {counsellors.map((each) => (
            <option key={each.id} value={each.id}>
              {each.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
