"use client";

import { use, useState, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import styles from "./dorm-health.module.css";
import { changeDormHealthStatusAction } from "./dorm-health-actions";
import {
  DORM_HEALTH_STATUS_WORDS,
  DORM_HEALTH_STATUSES,
  type DormHealthStatus,
  isDormHealthStatus,
  NO_DORM_HEALTH_STATUS,
} from "./dorm-health-status-ids";
import {
  NO_STATUS_MESSAGE,
  SetDormStatusMessage,
} from "./dorm-health-status-message";

/** A row's status as plain text, for an account that may not change it. */
export function DormHealthStatusLabel({
  status,
}: {
  status: DormHealthStatus | null;
}) {
  if (status === null) {
    return <span className={shared.emptyCell}>{NO_DORM_HEALTH_STATUS}</span>;
  }
  return <span>{DORM_HEALTH_STATUS_WORDS[status]}</span>;
}

/**
 * A row's status choice, saved as soon as another status is chosen.
 * What the server answers shows above the list, and the row follows
 * once the page is read again. A resident with none starts at "Belum
 * diisi", which cannot be chosen back.
 */
export function DormHealthStatusChoice({
  studentId,
  name,
  status,
}: {
  studentId: string;
  /** The resident's name, for the choice's label. */
  name: string;
  status: DormHealthStatus | null;
}) {
  const setMessage = use(SetDormStatusMessage);
  const [chosen, setChosen] = useState<DormHealthStatus | null>(null);
  const [pending, startSending] = useTransition();

  function choose(value: string) {
    if (!isDormHealthStatus(value)) return;
    setChosen(value);
    setMessage(NO_STATUS_MESSAGE);
    startSending(async () => {
      const answer = await sentOr(
        () => changeDormHealthStatusAction(studentId, value),
        refusedSave,
      );
      setMessage(answer);
      // Kept or refused, the row shows the status the page reads again.
      setChosen(null);
    });
  }

  return (
    <select
      className={`${shared.input} ${styles.statusChoice}`}
      aria-label={`Status ${name}`}
      value={chosen ?? status ?? ""}
      disabled={pending}
      onChange={(event) => choose(event.target.value)}
    >
      {status === null && (
        <option value="" disabled>
          {NO_DORM_HEALTH_STATUS}
        </option>
      )}
      {DORM_HEALTH_STATUSES.map((choice) => (
        <option key={choice} value={choice}>
          {DORM_HEALTH_STATUS_WORDS[choice]}
        </option>
      ))}
    </select>
  );
}
