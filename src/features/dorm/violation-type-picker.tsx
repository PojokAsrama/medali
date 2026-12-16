import shared from "@/ui/data-screen.module.css";
import {
  FOLLOW_UP_WORDS,
  LEVEL_WORDS,
  VIOLATION_LEVELS,
} from "./violation-type-ids";
import type { ViolationTypeRow } from "./violation-type-row";
import styles from "./violations.module.css";

/** A type as the list of Alasan pelanggaran offers it. */
function typeWords(type: ViolationTypeRow): string {
  return `${type.name} · ${type.points} poin · ${FOLLOW_UP_WORDS[type.followUp]}`;
}

/** Alasan pelanggaran: the types that are on, by level. No other words may be typed. */
export function TypePicker({
  types,
  typeId,
  onPick,
  label,
}: {
  types: ViolationTypeRow[];
  typeId: string;
  onPick: (typeId: string) => void;
  /** Its name, when no label around it says it. */
  label?: string;
}) {
  return (
    <select
      className={`${shared.input} ${styles.typePicker}`}
      aria-label={label}
      value={typeId}
      onChange={(event) => onPick(event.target.value)}
    >
      <option value="">Pilih jenis pelanggaran</option>
      {VIOLATION_LEVELS.map((level) => {
        const ofLevel = types.filter((type) => type.level === level);
        if (ofLevel.length === 0) return null;
        return (
          <optgroup key={level} label={LEVEL_WORDS[level]}>
            {ofLevel.map((type) => (
              <option key={type.id} value={type.id}>
                {typeWords(type)}
              </option>
            ))}
          </optgroup>
        );
      })}
    </select>
  );
}
