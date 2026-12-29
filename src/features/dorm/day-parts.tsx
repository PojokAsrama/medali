import shared from "@/ui/data-screen.module.css";
import { RELIGION_WORDS } from "./activity-words";
import { type DayPart, TIME_KIND_WORDS } from "./day-change";
import styles from "./schedule-message.module.css";

const DORM_WORDS = {
  dana_rakca: "Dana Rakca",
  cipta_bakti: "Cipta Bakti",
} as const;

function Part({ part }: { part: DayPart }) {
  return (
    <li>
      <b>
        {part.dorm ? `${DORM_WORDS[part.dorm]} · ` : ""}
        {TIME_KIND_WORDS[part.timeKind]} {part.time}
      </b>
      {part.place && <span>Tempat: {part.place}</span>}
      {part.religionPlaces.map(({ religions, place }) => (
        <span key={religions.join()}>
          {religions.map((religion) => RELIGION_WORDS[religion]).join("-")}:{" "}
          {place}
        </span>
      ))}
      {part.clothes && <span>Pakaian: {part.clothes}</span>}
      {part.links.map((link) => (
        <a
          key={link.url}
          className={shared.link}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {link.label || link.url}
        </a>
      ))}
      {part.deadline && <span>Deadline submit {part.deadline}</span>}
    </li>
  );
}

/** What a schedule message says about an activity on its date. */
export function DayParts({ parts }: { parts: DayPart[] | undefined }) {
  if (!parts || parts.length === 0) return null;
  return (
    <ul className={styles.parts}>
      {parts.map((part) => (
        <Part key={`${part.dorm} ${part.time}`} part={part} />
      ))}
    </ul>
  );
}
