"use client";

import { use, useState, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import type { CareRoom } from "./care-room-ids";
import styles from "./dorm-health.module.css";
import { changeDormHealthStatusAction } from "./dorm-health-actions";
import {
  DORM_HEALTH_STATUSES,
  type DormHealthStatus,
  isDormHealthStatus,
  NO_DORM_HEALTH_STATUS,
} from "./dorm-health-status-ids";
import {
  NO_STATUS_MESSAGE,
  SetDormStatusMessage,
} from "./dorm-health-status-message";
import { dormStatusWords } from "./dorm-health-status-words";

/** A row's status as plain text, for an account that may not change it. */
export function DormHealthStatusLabel({
  status,
  room,
}: {
  status: DormHealthStatus | null;
  room: CareRoom | null;
}) {
  if (status === null) {
    return <span className={shared.emptyCell}>{NO_DORM_HEALTH_STATUS}</span>;
  }
  return <span>{dormStatusWords(status, room)}</span>;
}

/** One choice of "Status": a status, or Isolasi Asrama in one room. */
interface StatusOption {
  value: string;
  status: DormHealthStatus;
  room: CareRoom | null;
}

const VALUE_PARTS = ":";

function optionOf(
  status: DormHealthStatus,
  room: CareRoom | null,
): StatusOption {
  const value = room === null ? status : [status, room.id].join(VALUE_PARTS);
  return { value, status, room };
}

/**
 * The choices of "Status": Isolasi Asrama once for each room, or alone
 * while there are none.
 */
function statusOptions(rooms: readonly CareRoom[]): StatusOption[] {
  return DORM_HEALTH_STATUSES.flatMap((status) => {
    if (status !== "dorm_isolation" || rooms.length === 0) {
      return [optionOf(status, null)];
    }
    return rooms.map((room) => optionOf(status, room));
  });
}

/**
 * A row's status choice, saved as soon as another status is chosen.
 * What the server answers shows above the list, and the row follows
 * once the page is read again. A resident with none starts at "Belum
 * diisi", which cannot be chosen back, and so does one in Isolasi Asrama
 * with no room yet while there are rooms.
 */
export function DormHealthStatusChoice({
  studentId,
  name,
  status,
  room,
  rooms,
}: {
  studentId: string;
  /** The resident's name, for the choice's label. */
  name: string;
  status: DormHealthStatus | null;
  /** The room the resident is in, for Isolasi Asrama. */
  room: CareRoom | null;
  /** The rooms offered with Isolasi Asrama. */
  rooms: readonly CareRoom[];
}) {
  const setMessage = use(SetDormStatusMessage);
  const [chosen, setChosen] = useState<string | null>(null);
  const [pending, startSending] = useTransition();

  const options = statusOptions(rooms);
  const now = status === null ? null : optionOf(status, room);
  const isNowOffered = options.some((option) => option.value === now?.value);

  function choose(value: string) {
    const [sentStatus = "", roomId = null] = value.split(VALUE_PARTS);
    if (!isDormHealthStatus(sentStatus)) return;
    setChosen(value);
    setMessage(NO_STATUS_MESSAGE);
    startSending(async () => {
      const answer = await sentOr(
        () => changeDormHealthStatusAction(studentId, sentStatus, roomId),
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
      value={chosen ?? now?.value ?? ""}
      disabled={pending}
      onChange={(event) => choose(event.target.value)}
    >
      {status === null && (
        <option value="" disabled>
          {NO_DORM_HEALTH_STATUS}
        </option>
      )}
      {now !== null && !isNowOffered && (
        <option value={now.value} disabled>
          {dormStatusWords(now.status, now.room)}
        </option>
      )}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {dormStatusWords(option.status, option.room)}
        </option>
      ))}
    </select>
  );
}
