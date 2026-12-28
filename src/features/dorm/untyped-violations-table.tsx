"use client";

import { useState, useTransition } from "react";
import { DORM_SHORT_NAMES } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { FormMessage, type FormState } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import { isOwnRecord } from "./own-record";
import { OwnRecordNote } from "./own-record-note";
import type { UntypedViolation } from "./untyped-violation";
import { setViolationTypeAction } from "./violation-type-actions";
import { TypePicker } from "./violation-type-picker";
import type { ViolationTypeRow } from "./violation-type-row";

export const NOTHING_UNTYPED = "Semua pelanggaran sudah berjenis.";

const START: FormState = { error: null, done: null };

function PickType({
  row,
  types,
  onAnswer,
}: {
  row: UntypedViolation;
  types: ViolationTypeRow[];
  onAnswer: (answer: FormState) => void;
}) {
  const [typeId, setTypeId] = useState("");
  const [pending, startSending] = useTransition();

  function press() {
    startSending(async () =>
      onAnswer(
        await sentOr(() => setViolationTypeAction(row.id, typeId), refusedSave),
      ),
    );
  }

  return (
    <div className={shared.actions}>
      <TypePicker
        types={types}
        typeId={typeId}
        onPick={setTypeId}
        label={`Jenis pelanggaran ${row.name}`}
      />
      <button
        type="button"
        className={shared.button}
        onClick={press}
        disabled={pending || typeId === ""}
      >
        Simpan jenis
      </button>
    </div>
  );
}

/**
 * "Pelanggaran belum berjenis": each violation recorded before "Jenis
 * pelanggaran" existed, with the reason as it was typed and a pick of its
 * type with "Simpan jenis", but not on the account's own violation. A
 * typed row leaves the list as the page is drawn again.
 */
export function UntypedViolationsTable({
  rows,
  types,
  ownStudentId,
}: {
  rows: UntypedViolation[];
  /** The types that are on. */
  types: ViolationTypeRow[];
  /** The student the account belongs to, or null. */
  ownStudentId: string | null;
}) {
  const [answer, setAnswer] = useState<FormState>(START);
  if (rows.length === 0) {
    return (
      <>
        <FormMessage state={answer} />
        <p className={shared.empty}>{NOTHING_UNTYPED}</p>
      </>
    );
  }
  return (
    <>
      <FormMessage state={answer} />
      <div className={shared.tableWrap}>
        <table className={`${shared.table} ${shared.stacked}`}>
          <thead>
            <tr>
              <th>Tanggal pelanggaran</th>
              <th>Mahasiswa</th>
              <th>Alasan pelanggaran</th>
              <th>Jenis pelanggaran</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td data-title="Tanggal pelanggaran">{shownDay(row.day)}</td>
                <td data-title="Mahasiswa">
                  <b className={shared.typed}>{row.name}</b>
                  <small className={shared.detail}>
                    {row.nim} · {DORM_SHORT_NAMES[row.dorm]}
                  </small>
                </td>
                <td data-title="Alasan pelanggaran">
                  <span className={shared.typed}>{row.reason}</span>
                </td>
                <td data-title="Jenis pelanggaran">
                  {isOwnRecord(ownStudentId, row.studentId) ? (
                    <OwnRecordNote />
                  ) : (
                    <PickType row={row} types={types} onAnswer={setAnswer} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
