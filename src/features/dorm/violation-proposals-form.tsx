"use client";

import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { sendForm } from "@/ui/send-form";
import { useSaveState } from "@/ui/use-save-state";
import { clockWords } from "./cleaning-proof-hours";
import { isOwnRecord } from "./own-record";
import { PunishmentFields } from "./punishment-fields";
import { CHOSEN_PUNISHMENTS } from "./violation-ids";
import {
  PROPOSAL_ANNOUNCEMENT_TIME,
  type ViolationProposal,
} from "./violation-proposal";
import {
  scheduleCleaningProposalsAction,
  scheduleViolationProposalsAction,
} from "./violation-proposal-actions";
import { proposalKey, withTicks } from "./violation-proposal-input";
import {
  type ProposalsFrom,
  ViolationProposalsTable,
} from "./violation-proposals-table";
import styles from "./violations.module.css";

const START: FormState = { error: null, done: null };

export const NOTHING_PROPOSED =
  "Tidak ada usulan pelanggaran. Usulan muncul 60 menit setelah kegiatan mulai, dari presensi lantai yang sudah diisi.";

export const NO_CLEANING_PROPOSED =
  "Tidak ada usulan dari pembersihan. Usulan muncul setelah jam kirim bukti ditutup, di lantai yang saklarnya menyala.";

const NOTHING: Record<ProposalsFrom, string> = {
  attendance: NOTHING_PROPOSED,
  cleaning: NO_CLEANING_PROPOSED,
};

/** Sends "Jadwalkan" of the list it belongs to. */
function send(from: ProposalsFrom, before: FormState, sent: FormData) {
  return from === "cleaning"
    ? scheduleCleaningProposalsAction(before, sent)
    : scheduleViolationProposalsAction(before, sent);
}

const HOUR = clockWords(PROPOSAL_ANNOUNCEMENT_TIME);

export const ANNOUNCED_WHEN = `Yang dijadwalkan sampai pukul ${HOUR} diumumkan hari itu juga pukul ${HOUR}; setelah itu, diumumkan esok harinya pukul ${HOUR}.`;

/**
 * The ticks of "Usulan otomatis" or "Usulan pembersihan", "Pilih semua" for the page, Jenis
 * hukuman of the ticked ones and "Jadwalkan". Nothing is ticked at
 * first. The scheduled rows leave the list as the page is drawn again,
 * and the answer stays.
 */
export function ViolationProposalsForm({
  newListId,
  rows,
  from = "attendance",
  ownStudentId,
}: {
  newListId: string;
  rows: ViolationProposal[];
  from?: ProposalsFrom;
  /** The student the account belongs to, whose mark has no tick, or null. */
  ownStudentId: string | null;
}) {
  // Kept as it was when the form opened: two presses of the button must
  // send the same key.
  const [id, setId] = useState(newListId);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [punishment, setPunishment] = useState<string>(CHOSEN_PUNISHMENTS[0]);
  const [otherPunishment, setOtherPunishment] = useState("");

  async function schedule(
    before: FormState,
    sent: FormData,
  ): Promise<FormState> {
    const after = await send(from, before, sent);
    if (after.done) {
      setTicked(new Set());
      setOtherPunishment("");
      setId(crypto.randomUUID());
    }
    return after;
  }

  const [state, action, pending] = useSaveState(schedule, START);

  if (rows.length === 0) {
    return (
      <>
        <FormMessage state={state} />
        <p className={shared.empty}>{NOTHING[from]}</p>
      </>
    );
  }
  const keys = rows
    .filter((row) => !isOwnRecord(ownStudentId, row.studentId))
    .map(proposalKey);
  // A tick of a row that left the list counts no more.
  const picked = keys.filter((key) => ticked.has(key));
  const tick = (some: string[], isTicked: boolean) =>
    setTicked(withTicks(ticked, some, isTicked));
  return (
    // noValidate: the server says what is wrong, in the app's own words.
    <form onSubmit={(event) => sendForm(event, action)} noValidate>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="punishment" value={punishment} />
      <input type="hidden" name="otherPunishment" value={otherPunishment} />
      {keys.length > 0 && (
        <label className={`${styles.tick} ${styles.spaced}`}>
          <input
            type="checkbox"
            checked={picked.length === keys.length}
            onChange={(event) => tick(keys, event.target.checked)}
          />
          Pilih semua di halaman ini
        </label>
      )}
      <ViolationProposalsTable
        rows={rows}
        from={from}
        ticked={ticked}
        onTick={(key, isTicked) => tick([key], isTicked)}
        ownStudentId={ownStudentId}
      />
      <div className={`${shared.form} ${styles.spaced}`}>
        <PunishmentFields
          punishment={punishment}
          onPunishment={setPunishment}
          otherPunishment={otherPunishment}
          onOtherPunishment={setOtherPunishment}
        />
        <div className={`${shared.actions} ${styles.full}`}>
          <button
            type="submit"
            className={shared.button}
            disabled={pending || picked.length === 0}
          >
            Jadwalkan ({picked.length})
          </button>
          <span className={styles.note}>{ANNOUNCED_WHEN}</span>
        </div>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
