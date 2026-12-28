import { isUuid } from "@/db/is-uuid";
import type { Parsed } from "@/parsed";
import {
  DAMAGE_ASSETS,
  DAMAGE_LEVELS,
  type DamageLevel,
  NAME_MAX,
  NAME_MIN,
  NOTE_MAX,
  OTHER_ASSET,
  OUTSIDE_AREAS,
  OUTSIDE_FLOOR,
  type Place,
} from "./damage-words";

export interface DamageFields {
  floor: string;
  placeKind: string;
  room: string;
  area: string;
  asset: string;
  otherAsset: string;
  level: string;
  note: string;
  receiver: string;
}

export type NewDamage = Place & {
  asset: string;
  level: DamageLevel;
  note: string;
  receiverId: string | null;
};

function refusal(error: string) {
  return { ok: false, error } as const;
}

function tidy(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** What two typed names are compared by: case and extra spaces do not count. */
export function nameKey(name: string): string {
  return tidy(name).toLowerCase();
}

function isName(name: string): boolean {
  return name.length >= NAME_MIN && name.length <= NAME_MAX;
}

function parsePlace(fields: DamageFields): Parsed<Place> {
  const area = tidy(fields.area);
  if (fields.floor === OUTSIDE_FLOOR) {
    if (!(OUTSIDE_AREAS as readonly string[]).includes(area)) {
      return refusal("Pilih area di luar gedung.");
    }
    return {
      ok: true,
      value: { floor: null, placeKind: "outside", placeName: area },
    };
  }
  if (!/^[1-8]$/.test(fields.floor)) return refusal("Pilih lantai.");
  const floor = Number(fields.floor);
  const { placeKind } = fields;
  if (placeKind === "shared") {
    if (!isName(area)) return refusal("Isi nama area bersama.");
    return { ok: true, value: { floor, placeKind, placeName: area } };
  }
  if (placeKind !== "room" && placeKind !== "in_front") {
    return refusal("Pilih tempat.");
  }
  const room = tidy(fields.room);
  if (room === "") return refusal("Pilih kamar.");
  return { ok: true, value: { floor, placeKind, placeName: room } };
}

function parseAsset(fields: DamageFields): Parsed<string> {
  if (!(DAMAGE_ASSETS as readonly string[]).includes(fields.asset)) {
    return refusal("Pilih aset yang rusak.");
  }
  if (fields.asset !== OTHER_ASSET) return { ok: true, value: fields.asset };
  const typed = tidy(fields.otherAsset);
  if (!isName(typed)) return refusal("Isi nama asetnya.");
  return { ok: true, value: typed };
}

/** Checks what the form of a damage report sent, field by field. */
export function parseDamage(fields: DamageFields): Parsed<NewDamage> {
  const place = parsePlace(fields);
  if (!place.ok) return place;
  const asset = parseAsset(fields);
  if (!asset.ok) return asset;
  const level = DAMAGE_LEVELS.find((each) => each === fields.level);
  if (!level) return refusal("Pilih tingkat kerusakan.");
  const note = fields.note.trim();
  if (note.length > NOTE_MAX) {
    return refusal(`Catatan paling banyak ${NOTE_MAX} huruf.`);
  }
  const isOutside = place.value.placeKind === "outside";
  if (isOutside && !isUuid(fields.receiver)) {
    return refusal("Pilih BAM - Aset & Logistik penerima laporan.");
  }
  const receiverId = isOutside ? fields.receiver : null;
  return {
    ok: true,
    value: { ...place.value, asset: asset.value, level, note, receiverId },
  };
}
