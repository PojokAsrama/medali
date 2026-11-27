import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import { RELIGIONS } from "./activity-ids";
import { RELIGION_WORDS } from "./activity-words";
import type { FormStart } from "./form-start";

/** A study program "Prodi peserta" offers. */
export interface ProgramChoice {
  id: number;
  name: string;
}

interface Choice {
  value: string;
  words: string;
}

/**
 * A part of the form with one box for all, and when it is not ticked, a
 * box for each choice. The ticks wrap onto the next line on a phone.
 */
function TickGroup({
  legend,
  allName,
  allWords,
  name,
  choices,
  start,
}: {
  legend: string;
  allName: string;
  allWords: string;
  name: string;
  choices: Choice[];
  /** The values ticked when the form opens; none for all. */
  start: string[];
}) {
  const [isAll, setAll] = useState(start.length === 0);
  return (
    <fieldset className={`${styles.full} ${styles.group}`}>
      <legend className={shared.label}>{legend}</legend>
      <div className={shared.roles}>
        <label className={`${shared.role} ${styles.tick}`}>
          <input
            type="checkbox"
            name={allName}
            checked={isAll}
            onChange={(event) => setAll(event.target.checked)}
          />
          {allWords}
        </label>
        {!isAll &&
          choices.map((choice) => (
            <label
              key={choice.value}
              className={`${shared.role} ${styles.tick}`}
            >
              <input
                type="checkbox"
                name={name}
                value={choice.value}
                defaultChecked={start.includes(choice.value)}
              />
              {choice.words}
            </label>
          ))}
      </div>
    </fieldset>
  );
}

/** "Agama peserta" and "Prodi peserta" of the activity form. */
export function AudienceFields({
  start,
  programs,
}: {
  start: FormStart;
  /** The study programs that exist, by name. */
  programs: ProgramChoice[];
}) {
  return (
    <>
      <TickGroup
        legend="Agama peserta"
        allName="allReligions"
        allWords="Semua agama"
        name="religions"
        choices={RELIGIONS.map((religion) => ({
          value: religion,
          words: RELIGION_WORDS[religion],
        }))}
        start={start.religions}
      />
      <TickGroup
        legend="Prodi peserta"
        allName="allStudyPrograms"
        allWords="Semua prodi"
        name="studyProgramIds"
        choices={programs.map((program) => ({
          value: String(program.id),
          words: program.name,
        }))}
        start={start.studyProgramIds.map(String)}
      />
    </>
  );
}
