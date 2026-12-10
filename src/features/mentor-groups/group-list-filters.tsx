import { stageName } from "@/academic-periods/stages";
import shared from "@/ui/data-screen.module.css";
import type { GroupChoices } from "./group-choices";
import type { GroupListFilters } from "./group-list-address";

const SEARCH_WORDS = "Cari kode kelompok atau nama pengasuh";

/** The search and the Program studi and Tahapan choices above the list. */
export function GroupListFilterRow({
  filters,
  choices,
}: {
  filters: GroupListFilters;
  choices: GroupChoices;
}) {
  return (
    <div className={shared.filters}>
      <input
        name="q"
        className={shared.input}
        placeholder={SEARCH_WORDS}
        defaultValue={filters.query}
        aria-label={SEARCH_WORDS}
      />
      <select
        name="prodi"
        className={shared.input}
        defaultValue={filters.studyProgramId ?? ""}
        aria-label="Program studi"
      >
        <option value="">Semua prodi</option>
        {choices.programs.map((program) => (
          <option key={program.id} value={program.id}>
            {program.name}
          </option>
        ))}
      </select>
      <select
        name="tahap"
        className={shared.input}
        defaultValue={filters.stage ?? ""}
        aria-label="Tahapan"
      >
        <option value="">Semua tahapan</option>
        {choices.stages.map((stage) => (
          <option key={stage} value={stage}>
            Tahap {stageName(stage)}
          </option>
        ))}
      </select>
      <button type="submit" className={shared.quiet}>
        Cari
      </button>
    </div>
  );
}
