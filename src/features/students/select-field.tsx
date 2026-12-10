import shared from "@/ui/data-screen.module.css";
import styles from "./new-students.module.css";

interface SelectFieldProps {
  label: string;
  name: string;
  /** Each choice as the value sent and the words shown. */
  choices: readonly (readonly [value: string, shown: string])[];
  /** The choice the field starts on, and goes back to when the form is sent. */
  chosen: string;
  /** Given when another part of the form follows this choice. */
  onChoose?: (value: string) => void;
  /** A line under the choice, given when the choice needs one. */
  hint?: string;
}

export function SelectField({
  label,
  name,
  choices,
  chosen,
  onChoose,
  hint,
}: SelectFieldProps) {
  const hintId = `${name}-hint`;
  const field = (
    <label className={shared.field}>
      {label}
      <select
        name={name}
        className={shared.input}
        defaultValue={chosen}
        aria-describedby={hint === undefined ? undefined : hintId}
        onChange={onChoose && ((event) => onChoose(event.target.value))}
      >
        {choices.map(([value, shown]) => (
          <option key={value} value={value}>
            {shown}
          </option>
        ))}
      </select>
    </label>
  );
  if (hint === undefined) return field;
  return (
    <div className={styles.hintedField}>
      {field}
      <p id={hintId} className={shared.detail}>
        {hint}
      </p>
    </div>
  );
}
