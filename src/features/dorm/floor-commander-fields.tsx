"use client";

import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import type { FormStart } from "./form-start";
import type { OfferedType } from "./violation-draft";

type Start = Pick<
  FormStart,
  | "byFloorCommanders"
  | "allowsMenstruation"
  | "allowsGhusl"
  | "lateTypeId"
  | "absentTypeId"
>;

/**
 * A type of violation to propose, or "Tidak ada". A type switched off
 * since it was picked is not offered, so the field starts at "Tidak ada".
 */
function TypeField({
  label,
  name,
  start,
  types,
}: {
  label: string;
  name: string;
  start: string | null;
  types: OfferedType[];
}) {
  const picked = types.find((type) => type.id === start);
  return (
    <label className={`${shared.field} ${styles.full} ${styles.fits}`}>
      {label}
      <select
        name={name}
        className={shared.input}
        defaultValue={picked?.id ?? ""}
      >
        <option value="">Tidak ada</option>
        {types.map((type) => (
          <option key={type.id} value={type.id}>
            {`${type.name} · ${type.points} poin`}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * "Presensi oleh komandan lantai", with "Boleh Haid", "Boleh Mandi
 * wajib", "Pelanggaran bila telat" and "Pelanggaran bila tidak hadir"
 * shown only while it is ticked.
 */
export function FloorCommanderFields({
  start,
  types,
}: {
  start: Start;
  /** The types of "Jenis pelanggaran" that are on. */
  types: OfferedType[];
}) {
  const [byCommanders, setByCommanders] = useState(start.byFloorCommanders);
  return (
    <>
      <label className={shared.role}>
        <input
          type="checkbox"
          name="byFloorCommanders"
          defaultChecked={start.byFloorCommanders}
          onChange={(event) => setByCommanders(event.target.checked)}
        />
        <span>
          Presensi oleh komandan lantai
          <small className={shared.detail}>
            Untuk Kategori Ibadah, presensi diisi oleh BAM - Kerohanian.
          </small>
        </span>
      </label>
      {byCommanders && (
        <>
          <label className={shared.role}>
            <input
              type="checkbox"
              name="allowsMenstruation"
              defaultChecked={start.allowsMenstruation}
            />
            Boleh Haid
          </label>
          <label className={shared.role}>
            <input
              type="checkbox"
              name="allowsGhusl"
              defaultChecked={start.allowsGhusl}
            />
            Boleh Mandi wajib
          </label>
          <TypeField
            label="Pelanggaran bila telat"
            name="lateTypeId"
            start={start.lateTypeId}
            types={types}
          />
          <TypeField
            label="Pelanggaran bila tidak hadir"
            name="absentTypeId"
            start={start.absentTypeId}
            types={types}
          />
        </>
      )}
    </>
  );
}
