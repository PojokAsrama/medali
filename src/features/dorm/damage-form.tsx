"use client";

import { unstable_rethrow } from "next/navigation";
import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { sendDamageReportAction } from "./damage-actions";
import type { DamageFields } from "./damage-input";
import {
  DAMAGE_ASSETS,
  DAMAGE_LEVEL_WORDS,
  DAMAGE_LEVELS,
  FLOOR_PLACE_WORDS,
  NAME_MAX,
  NOTE_MAX,
  OTHER_ASSET,
  OUTSIDE_AREAS,
  OUTSIDE_FLOOR,
} from "./damage-words";
import { PhotoCamera } from "./photo-camera";

const EMPTY: DamageFields = {
  floor: "",
  placeKind: "",
  room: "",
  area: "",
  asset: "",
  otherAsset: "",
  level: "",
  note: "",
  receiver: "",
};

const SEND_FAILED =
  "Laporan tidak terkirim. Periksa koneksi internet, lalu tekan Kirim laporan lagi.";

export interface DamageReceiver {
  studentId: string;
  name: string;
}

export interface DamageRoom {
  floor: number;
  number: string;
}

function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly (readonly [string, string])[];
  onChange: (value: string) => void;
}) {
  return (
    <label className={shared.field}>
      {label}
      <select
        className={shared.input}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Pilih</option>
        {options.map(([option, words]) => (
          <option key={option} value={option}>
            {words}
          </option>
        ))}
      </select>
    </label>
  );
}

const same = (name: string) => [name, name] as const;

/** The asset staff an outside report is sent to. */
function ReceiverField({
  value,
  staff,
  onChange,
}: {
  value: string;
  staff: readonly DamageReceiver[];
  onChange: (value: string) => void;
}) {
  if (staff.length === 0) {
    return (
      <p className={shared.empty}>
        Belum ada BAM - Aset & Logistik di asrama ini, jadi laporan luar gedung
        belum dapat dikirim. Hubungi Pengelola Asrama.
      </p>
    );
  }
  return (
    <Choice
      label="Penerima (BAM - Aset & Logistik)"
      value={value}
      options={staff.map((one) => [one.studentId, one.name] as const)}
      onChange={onChange}
    />
  );
}

/** Where the damage is: a floor and a place on it, or an outside area. */
function PlaceFields({
  fields,
  rooms,
  set,
}: {
  fields: DamageFields;
  rooms: readonly DamageRoom[];
  set: (values: Partial<DamageFields>) => void;
}) {
  const floors = [...new Set(rooms.map((room) => String(room.floor)))];
  const onFloor = rooms.filter((room) => String(room.floor) === fields.floor);
  const isOutside = fields.floor === OUTSIDE_FLOOR;
  const isRoom = fields.placeKind === "room" || fields.placeKind === "in_front";
  return (
    <>
      <Choice
        label="Lantai"
        value={fields.floor}
        options={[
          ...floors.map((floor) => [floor, `Lantai ${floor}`] as const),
          [OUTSIDE_FLOOR, "Luar gedung"],
        ]}
        onChange={(floor) => set({ floor, placeKind: "", room: "", area: "" })}
      />
      {isOutside && (
        <Choice
          label="Area luar"
          value={fields.area}
          options={OUTSIDE_AREAS.map(same)}
          onChange={(area) => set({ area })}
        />
      )}
      {!isOutside && fields.floor !== "" && (
        <Choice
          label="Tempat"
          value={fields.placeKind}
          options={Object.entries(FLOOR_PLACE_WORDS)}
          onChange={(placeKind) => set({ placeKind, room: "", area: "" })}
        />
      )}
      {isRoom && (
        <Choice
          label="Kamar"
          value={fields.room}
          options={onFloor.map((room) => same(room.number))}
          onChange={(room) => set({ room })}
        />
      )}
      {fields.placeKind === "shared" && (
        <label className={shared.field}>
          Nama area bersama
          <input
            className={shared.input}
            maxLength={NAME_MAX}
            placeholder="Mis. toilet timur, ruang jemur"
            value={fields.area}
            onChange={(event) => set({ area: event.target.value })}
          />
        </label>
      )}
    </>
  );
}

/** "Lapor kerusakan": the fields, then the camera that sends them with its photo. */
export function DamageForm({
  rooms,
  staff,
}: {
  rooms: readonly DamageRoom[];
  staff: readonly DamageReceiver[];
}) {
  const [fields, setFields] = useState(EMPTY);
  // The key of the report: a report sent twice is kept once.
  const [reportId, setReportId] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function set(values: Partial<DamageFields>): void {
    setFields((before) => ({ ...before, ...values }));
  }

  async function send(photo: Blob): Promise<string | null> {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    form.set("reportId", reportId ?? "");
    form.set("photo", photo, "foto-kerusakan.jpg");
    try {
      const sent = await sendDamageReportAction(form);
      if (!sent.ok) return sent.error;
      setDone(sent.value);
      setReportId(null);
      setFields(EMPTY);
      return null;
    } catch (error) {
      unstable_rethrow(error);
      return SEND_FAILED;
    }
  }

  return (
    <>
      <div className={shared.form}>
        <PlaceFields fields={fields} rooms={rooms} set={set} />
        {fields.floor === OUTSIDE_FLOOR && (
          <ReceiverField
            value={fields.receiver}
            staff={staff}
            onChange={(receiver) => set({ receiver })}
          />
        )}
        <Choice
          label="Aset yang rusak"
          value={fields.asset}
          options={DAMAGE_ASSETS.map(same)}
          onChange={(asset) => set({ asset, otherAsset: "" })}
        />
        {fields.asset === OTHER_ASSET && (
          <label className={shared.field}>
            Nama aset
            <input
              className={shared.input}
              maxLength={NAME_MAX}
              value={fields.otherAsset}
              onChange={(event) => set({ otherAsset: event.target.value })}
            />
          </label>
        )}
        <Choice
          label="Tingkat kerusakan"
          value={fields.level}
          options={DAMAGE_LEVELS.map((level) => {
            const { name, description } = DAMAGE_LEVEL_WORDS[level];
            return [level, `${name}: ${description}`] as const;
          })}
          onChange={(level) => set({ level })}
        />
        <label className={shared.field}>
          Catatan (boleh kosong)
          <textarea
            className={shared.input}
            maxLength={NOTE_MAX}
            value={fields.note}
            onChange={(event) => set({ note: event.target.value })}
          />
        </label>
      </div>
      {done !== null && <p className={shared.done}>{done}</p>}
      {reportId === null ? (
        <div className={shared.actions}>
          <button
            type="button"
            className={shared.button}
            onClick={() => {
              setDone(null);
              setReportId(crypto.randomUUID());
            }}
          >
            Ambil foto kerusakan
          </button>
        </div>
      ) : (
        <PhotoCamera
          facing="environment"
          canSwitch
          opensAtOnce
          note="Foto kerusakannya dengan kamera."
          sendLabel="Kirim laporan"
          previewAlt="Pratinjau foto kerusakan"
          send={send}
          onCancel={() => setReportId(null)}
        />
      )}
    </>
  );
}
