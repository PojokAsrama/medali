"use client";

import { useState, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import { audienceWords, dayWords } from "./activity-words";
import { ChangeButton } from "./change-button";
import { DayParts } from "./day-parts";
import styles from "./schedule-message.module.css";
import {
  cancelScheduleMessageAction,
  sendScheduleMessageAction,
} from "./schedule-message-actions";
import { type PlannedActivity, planSchedule } from "./schedule-message-plan";
import { readScheduleMessage } from "./schedule-message-read";
import type {
  ScheduleMessageContext,
  SentMessage,
} from "./schedule-message-store";

function kindWords(planned: PlannedActivity): string {
  return planned.isAdded
    ? "Kegiatan baru untuk tanggal ini"
    : "Mengubah kegiatan rutin";
}

function Reading({ planned }: { planned: PlannedActivity }) {
  return (
    <li className={styles.entry}>
      <b>{planned.name}</b>
      <span className={shared.detail}>
        {kindWords(planned)} · {audienceWords(planned.audience)}
      </span>
      <DayParts parts={planned.parts} />
    </li>
  );
}

function sentWords(sent: SentMessage): string {
  const moment = new Date(sent.sentAt).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${sent.sentBy} · ${moment} WIB`;
}

function Bubble({
  sent,
  onEdit,
  onCancelled,
}: {
  sent: SentMessage;
  onEdit: () => void;
  onCancelled: (done: string) => void;
}) {
  return (
    <li className={styles.bubble}>
      <b>Jadwal {dayWords(sent.day)}</b>
      <span className={shared.detail}>{sentWords(sent)}</span>
      <p className={styles.message}>{sent.message}</p>
      <span className={shared.rowActions}>
        <button type="button" className={shared.link} onClick={onEdit}>
          Edit
        </button>
        <ChangeButton
          send={() => cancelScheduleMessageAction(sent.day)}
          question={`Batalkan jarkom ${dayWords(sent.day)}? Jadwalnya kembali seperti biasa.`}
          look={shared.danger}
          onDone={onCancelled}
        >
          Batalkan
        </ChangeButton>
      </span>
    </li>
  );
}

/**
 * "Tempel jarkom": the message is pasted and corrected in one box, what is
 * read shows under it at once, and "Kirim" changes the schedule of its
 * date. The messages sent for today and later show as bubbles.
 */
export function ScheduleMessageBox({
  context,
  today,
}: {
  context: ScheduleMessageContext;
  today: string;
}) {
  const [message, setMessage] = useState("");
  const [cancelled, setCancelled] = useState<string[]>([]);
  const [state, setState] = useState<FormState>({ error: null, done: null });
  const [pending, startSending] = useTransition();

  const read = readScheduleMessage(message);
  const before = context.sent.find((sent) => sent.day === read.day);
  const plan = planSchedule(read, {
    activities: context.activities,
    addedIds: new Set(before?.addedIds),
    today,
  });
  const isEmpty = message.trim() === "";
  const maySend = !isEmpty && plan.faults.length === 0 && !pending;

  function write(text: string) {
    setMessage(text);
    setState({ error: null, done: null });
  }

  function edit(sent: SentMessage) {
    write(sent.message);
    setCancelled(sent.cancelledIds);
  }

  function toggle(id: string) {
    setCancelled((ids) =>
      ids.includes(id) ? ids.filter((each) => each !== id) : [...ids, id],
    );
  }

  function send() {
    const form = new FormData();
    form.set("message", message);
    for (const id of cancelled) form.append("cancelled", id);
    startSending(async () => {
      const after = await sentOr(
        () => sendScheduleMessageAction(form),
        refusedSave,
      );
      setState(after);
      if (!after.done) return;
      setMessage("");
      setCancelled([]);
    });
  }

  return (
    <section className={styles.box}>
      <h2 className={shared.heading}>Tempel jarkom</h2>
      <textarea
        className={`${shared.input} ${styles.text}`}
        rows={isEmpty ? 3 : 14}
        value={message}
        onChange={(event) => write(event.target.value)}
        aria-label="Teks jarkom"
        placeholder="Tempel teks jadwal dari WhatsApp di sini."
      />
      {!isEmpty && (
        <>
          {plan.day && (
            <p>
              <b>{dayWords(plan.day)}</b>
              {before && " · mengganti jarkom yang sudah dikirim"}
            </p>
          )}
          {plan.faults.length > 0 && (
            <ul className={styles.list}>
              {plan.faults.map((fault) => (
                <li
                  key={`${fault.line} ${fault.text} ${fault.reason}`}
                  className={shared.error}
                >
                  {fault.line > 0 && `Baris ${fault.line}: `}
                  {fault.text && `"${fault.text}". `}
                  {fault.reason}
                </li>
              ))}
            </ul>
          )}
          <ul className={styles.list}>
            {plan.activities.map((planned) => (
              <Reading
                key={planned.activityId ?? planned.name}
                planned={planned}
              />
            ))}
          </ul>
          {plan.unmentioned.length > 0 && (
            <fieldset className={styles.list}>
              <legend className={shared.warningNote}>
                Tidak disebut di jarkom, jadi tetap ada. Centang yang
                ditiadakan.
              </legend>
              {plan.unmentioned.map((activity) => (
                <label key={activity.id} className={shared.role}>
                  <input
                    type="checkbox"
                    checked={cancelled.includes(activity.id)}
                    onChange={() => toggle(activity.id)}
                  />
                  Ditiadakan: {activity.name}
                </label>
              ))}
            </fieldset>
          )}
        </>
      )}
      <div className={shared.actions}>
        <button
          type="button"
          className={shared.button}
          disabled={!maySend}
          onClick={send}
        >
          {pending ? "Mengirim…" : "Kirim"}
        </button>
      </div>
      <FormMessage state={state} />
      {context.sent.length > 0 && (
        <ul className={styles.list}>
          {context.sent.map((sent) => (
            <Bubble
              key={sent.day}
              sent={sent}
              onEdit={() => edit(sent)}
              onCancelled={(done) => setState({ error: null, done })}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
