"use client";

import { useRouter } from "next/navigation";
import shared from "@/ui/data-screen.module.css";
import type { SemesterChoice } from "./evaluation-recap";
import { evaluationRecapAddress } from "./evaluation-recap-address";

/** The semester of the recap, kept in the address of the page. */
export function RecapSemesterPick({
  semesters,
  shown,
}: {
  semesters: SemesterChoice[];
  /** The semester the recap shows. */
  shown: string;
}) {
  const router = useRouter();
  return (
    <div className={shared.filters}>
      <select
        className={shared.input}
        aria-label="Semester"
        value={shown}
        onChange={(event) =>
          router.push(evaluationRecapAddress(event.target.value), {
            scroll: false,
          })
        }
      >
        {semesters.map((each) => (
          <option key={each.id} value={each.id}>
            {each.title}
          </option>
        ))}
      </select>
    </div>
  );
}
