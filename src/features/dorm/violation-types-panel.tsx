"use client";

import { Fragment, useState, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import { sendForm } from "@/ui/send-form";
import { toneBadge } from "@/ui/tone-badge";
import { useSaveState } from "@/ui/use-save-state";
import { REASON_MAX_LENGTH } from "./violation-ids";
import {
  addViolationTypeAction,
  changeViolationTypeAction,
  switchViolationTypeAction,
} from "./violation-type-actions";
import {
  FOLLOW_UP_WORDS,
  LEVEL_WORDS,
  TYPE_CODE_MAX_LENGTH,
  TYPE_POINTS_MAX,
  TYPE_POINTS_MIN,
  VIOLATION_FOLLOW_UPS,
  VIOLATION_LEVELS,
} from "./violation-type-ids";
import type { ViolationTypeRow } from "./violation-type-row";
import styles from "./violations.module.css";

const START: FormState = { error: null, done: null };

/**
 * The fields of a type, empty for "Tambah jenis" or holding the type for
 * "Ubah". Sent as one form, checked again by the server.
 */
function TypeFields({ type }: { type: ViolationTypeRow | null }) {
  return (
    <>
      <label className={`${shared.field} ${styles.field}`}>
        Kode
        <input
          name="code"
          className={shared.input}
          maxLength={TYPE_CODE_MAX_LENGTH}
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={type?.code ?? ""}
        />
      </label>
      <label className={`${shared.field} ${styles.field} ${styles.full}`}>
        Nama jenis pelanggaran
        <input
          name="name"
          className={shared.input}
          maxLength={REASON_MAX_LENGTH}
          defaultValue={type?.name ?? ""}
        />
      </label>
      <label className={`${shared.field} ${styles.field}`}>
        Tingkat
        <select
          name="level"
          className={shared.input}
          defaultValue={type?.level ?? VIOLATION_LEVELS[0]}
        >
          {VIOLATION_LEVELS.map((level) => (
            <option key={level} value={level}>
              {LEVEL_WORDS[level]}
            </option>
          ))}
        </select>
      </label>
      <label className={`${shared.field} ${styles.field}`}>
        Poin
        <input
          name="points"
          type="number"
          inputMode="numeric"
          min={TYPE_POINTS_MIN}
          max={TYPE_POINTS_MAX}
          step={1}
          className={shared.input}
          defaultValue={type?.points ?? ""}
        />
      </label>
      <label className={`${shared.field} ${styles.field}`}>
        Tindak lanjut
        <select
          name="followUp"
          className={shared.input}
          defaultValue={type?.followUp ?? VIOLATION_FOLLOW_UPS[0]}
        >
          {VIOLATION_FOLLOW_UPS.map((followUp) => (
            <option key={followUp} value={followUp}>
              {FOLLOW_UP_WORDS[followUp]}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

function AddTypeForm() {
  // A new form after each type added, so its fields start empty again.
  const [round, setRound] = useState(0);

  async function add(before: FormState, sent: FormData): Promise<FormState> {
    const after = await addViolationTypeAction(before, sent);
    if (after.done) setRound((count) => count + 1);
    return after;
  }

  const [state, action, pending] = useSaveState(add, START);
  return (
    // noValidate: the server says what is wrong, in the app's own words.
    <form
      key={round}
      onSubmit={(event) => sendForm(event, action)}
      noValidate
      className={`${shared.form} ${styles.next}`}
    >
      <TypeFields type={null} />
      <div className={`${shared.actions} ${styles.full}`}>
        <button type="submit" className={shared.button} disabled={pending}>
          Tambah jenis
        </button>
      </div>
      <div className={styles.full}>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

function ChangeTypeForm({
  type,
  onClose,
}: {
  type: ViolationTypeRow;
  onClose: (answer: FormState) => void;
}) {
  async function change(before: FormState, sent: FormData) {
    const after = await changeViolationTypeAction(before, sent);
    if (after.done) onClose(after);
    return after;
  }

  const [state, action, pending] = useSaveState(change, START);
  return (
    <form
      onSubmit={(event) => sendForm(event, action)}
      noValidate
      className={`${shared.form} ${styles.next}`}
    >
      <input type="hidden" name="id" value={type.id} />
      <input type="hidden" name="version" value={type.version} />
      <TypeFields type={type} />
      <div className={`${shared.actions} ${styles.full}`}>
        <button type="submit" className={shared.button} disabled={pending}>
          Simpan
        </button>
        <button
          type="button"
          className={shared.quiet}
          onClick={() => onClose(START)}
        >
          Batal
        </button>
      </div>
      <div className={styles.full}>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

function SwitchButton({
  type,
  onAnswer,
}: {
  type: ViolationTypeRow;
  onAnswer: (answer: FormState) => void;
}) {
  const [pending, startSending] = useTransition();

  function press() {
    startSending(async () =>
      onAnswer(
        await sentOr(
          () => switchViolationTypeAction(type.id, !type.active),
          refusedSave,
        ),
      ),
    );
  }

  return (
    <button
      type="button"
      className={type.active ? shared.danger : shared.quiet}
      onClick={press}
      disabled={pending}
    >
      {type.active ? "Nonaktifkan" : "Aktifkan"}
    </button>
  );
}

function TypeRow({
  type,
  onAnswer,
  onChange,
}: {
  type: ViolationTypeRow;
  onAnswer: (answer: FormState) => void;
  onChange: () => void;
}) {
  return (
    <tr>
      <td data-title="Kode">{type.code}</td>
      <td className={shared.rowHeading} data-title="Nama">
        <b className={shared.typed}>{type.name}</b>
      </td>
      <td data-title="Tingkat">{LEVEL_WORDS[type.level]}</td>
      <td data-title="Poin">{type.points}</td>
      <td data-title="Tindak lanjut">{FOLLOW_UP_WORDS[type.followUp]}</td>
      <td data-title="Status">
        <span className={toneBadge(type.active ? "good" : "plain")}>
          {type.active ? "Aktif" : "Nonaktif"}
        </span>
      </td>
      <td className={shared.rowActions}>
        <button type="button" className={shared.quiet} onClick={onChange}>
          Ubah
        </button>
        <SwitchButton type={type} onAnswer={onAnswer} />
      </td>
    </tr>
  );
}

/**
 * "Jenis pelanggaran" for BAM - KI and BAM - Kabid Sisfo: every type with
 * its Kode, level, points and follow-up, "Tambah jenis", and "Ubah" and
 * "Nonaktifkan" or "Aktifkan" on each. A type switched off is no longer
 * offered when a violation is recorded.
 */
export function ViolationTypesPanel({ types }: { types: ViolationTypeRow[] }) {
  const [answer, setAnswer] = useState<FormState>(START);
  const [changing, setChanging] = useState<string | null>(null);
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Jenis pelanggaran</h2>
      <p className={styles.sub}>
        Daftar yang dipilih saat mencatat pelanggaran. Poin tersimpan pada
        pelanggaran saat dicatat, jadi perubahan poin tidak mengubah pelanggaran
        yang sudah tercatat.
      </p>
      <AddTypeForm />
      <FormMessage state={answer} />
      <div className={shared.tableWrap}>
        <table className={`${shared.table} ${shared.stacked}`}>
          <thead>
            <tr>
              <th>Kode</th>
              <th>Nama</th>
              <th>Tingkat</th>
              <th>Poin</th>
              <th>Tindak lanjut</th>
              <th>Status</th>
              <th>
                <span className={shared.hidden}>Tindakan</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {types.map((type) => (
              <Fragment key={type.id}>
                <TypeRow
                  type={type}
                  onAnswer={setAnswer}
                  onChange={() => {
                    setAnswer(START);
                    setChanging(type.id);
                  }}
                />
                {changing === type.id && (
                  <tr>
                    <td colSpan={7}>
                      <ChangeTypeForm
                        type={type}
                        onClose={(after) => {
                          setAnswer(after);
                          setChanging(null);
                        }}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
