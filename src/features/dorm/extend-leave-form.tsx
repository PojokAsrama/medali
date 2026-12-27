"use client";

import { useState, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import styles from "./leave.module.css";
import { extendLeaveAction, extendSickLeaveAction } from "./leave-actions";
import type { ExtendAnswer, LeaveCard } from "./leave-card";
import { EXTENSION_REASON_MAX_LENGTH } from "./leave-ids";

function notSent(message: string): ExtendAnswer {
  return { ...refusedSave(message), card: null };
}

/**
 * "Perpanjang jam kembali" on the card of approved leave. Pressed, it
 * opens "Jam kembali baru", which starts at the return time now and
 * offers none earlier or past the latest one, and "Alasan". The server
 * checks both again. What it answered goes to `onAnswer`.
 */
export function ExtendLeaveForm({
  card,
  onlySick,
  onAnswer,
}: {
  card: Pick<LeaveCard, "id" | "end" | "endsAt" | "extendsUntil">;
  /** Whether the account extends sick leave alone: BAM - Kesehatan, through its own right. */
  onlySick: boolean;
  onAnswer: (answer: ExtendAnswer) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [time, setTime] = useState(card.endsAt);
  const [reason, setReason] = useState("");
  const [pending, startSending] = useTransition();

  function open() {
    setTime(card.endsAt);
    setIsOpen(true);
  }

  const extend = onlySick ? extendSickLeaveAction : extendLeaveAction;

  function send() {
    startSending(async () => {
      const answer = await sentOr(() => extend(card.id, time, reason), notSent);
      onAnswer(answer);
      if (answer.done === null) return;
      setIsOpen(false);
      setReason("");
    });
  }

  if (!isOpen) {
    return (
      <div className={styles.decide}>
        <button type="button" className={shared.quiet} onClick={open}>
          Perpanjang jam kembali
        </button>
      </div>
    );
  }
  return (
    <div className={styles.decide}>
      <label className={styles.recordTime}>
        Jam kembali baru
        <input
          type="datetime-local"
          className={shared.input}
          value={time}
          min={card.endsAt}
          max={card.extendsUntil}
          onChange={(event) => setTime(event.target.value)}
        />
      </label>
      <label className={styles.recordTime}>
        Alasan
        <input
          className={shared.input}
          placeholder="Contoh: antri di RS, tidak ada transportasi"
          maxLength={EXTENSION_REASON_MAX_LENGTH}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <button
        type="button"
        className={shared.button}
        disabled={pending}
        onClick={send}
      >
        Simpan perpanjangan
      </button>
      <button
        type="button"
        className={shared.quiet}
        disabled={pending}
        onClick={() => setIsOpen(false)}
      >
        Batal
      </button>
      <span className={styles.quietLine}>
        Jam kembali sekarang {card.end}. Paling lama 24 jam sekali perpanjangan.
        Jangan menulis diagnosis atau data kesehatan.
      </span>
    </div>
  );
}
