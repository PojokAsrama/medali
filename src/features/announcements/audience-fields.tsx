import shared from "@/ui/data-screen.module.css";
import styles from "./announcements.module.css";
import {
  AUDIENCE_KINDS,
  AUDIENCE_TITLES,
  type AudienceChoices,
} from "./poster-audience";
import type { PosterFields } from "./poster-input";

/** The ticks of one list, which wrap onto the next line on a phone. */
function Ticks({
  legend,
  choices,
  ticked,
  onChange,
}: {
  legend: string;
  choices: { value: string; words: string }[];
  ticked: string[];
  onChange: (ticked: string[]) => void;
}) {
  function toggle(value: string, isTicked: boolean) {
    const others = ticked.filter((other) => other !== value);
    onChange(isTicked ? [...others, value] : others);
  }

  return (
    <fieldset className={`${styles.full} ${styles.group}`}>
      <legend className={shared.label}>{legend}</legend>
      <div className={shared.roles}>
        {choices.map(({ value, words }) => (
          <label key={value} className={`${shared.role} ${styles.tick}`}>
            <input
              type="checkbox"
              checked={ticked.includes(value)}
              onChange={(event) => toggle(value, event.target.checked)}
            />
            {words}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * The angkatan to tick: those there are, and those the poster already has,
 * so one that holds no student any more can still be taken off.
 */
function yearsToTick(offered: number[], ticked: string[]): string[] {
  const years = new Set([...offered.map(String), ...ticked]);
  return [...years].sort().reverse();
}

/** "Sasaran": every student, or the angkatan and prodi ticked. */
export function AudienceFields({
  fields,
  choices,
  onChange,
}: {
  fields: PosterFields;
  choices: AudienceChoices;
  onChange: (changed: Partial<PosterFields>) => void;
}) {
  return (
    <>
      <label className={shared.field}>
        Sasaran
        <select
          className={shared.input}
          value={fields.audience}
          onChange={(event) => onChange({ audience: event.target.value })}
        >
          {AUDIENCE_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {AUDIENCE_TITLES[kind]}
            </option>
          ))}
        </select>
      </label>
      {fields.audience === "some" && (
        <>
          <Ticks
            legend="Angkatan (kosongkan bila semua angkatan)"
            choices={yearsToTick(choices.cohortYears, fields.cohortYears).map(
              (year) => ({ value: year, words: year }),
            )}
            ticked={fields.cohortYears}
            onChange={(cohortYears) => onChange({ cohortYears })}
          />
          <Ticks
            legend="Prodi (kosongkan bila semua prodi)"
            choices={choices.programs.map(({ id, name }) => ({
              value: String(id),
              words: name,
            }))}
            ticked={fields.studyProgramIds}
            onChange={(studyProgramIds) => onChange({ studyProgramIds })}
          />
          <p className={`${styles.full} ${styles.hint}`}>
            Bila angkatan dan prodi sama-sama dicentang, poster hanya tampil
            untuk mahasiswa yang cocok dengan keduanya.
          </p>
        </>
      )}
    </>
  );
}
