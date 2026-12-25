import { roomsOf } from "./floor-plan";

/** What the 3D building shows: its outside, or its floors behind glass. */
export type BuildingMode = "outside" | "inside";

export const LOADING_WORDS = "Memuat model 3D…";
export const OUTSIDE_WORDS =
  "Tampak luar · seret untuk memutar, gulir untuk memperbesar";
export const NO_3D_WORDS =
  "Tampilan 3D tidak dapat dimuat di perangkat ini. Ini gambar gedungnya.";

export function floorWords(floor: number): string {
  if (floor === 1) {
    return "Lantai 1 · ruang layanan, ibadah, dan area komunal";
  }
  return `Lantai ${floor} · ${roomsOf(floor).length} kamar · tiap kamar 2 ranjang susun untuk 4 orang`;
}

export function risingWords(floor: number): string {
  return `Menyusun lantai ${floor} dari 8…`;
}

export function roomWords(floor: number): string {
  return `Di dalam kamar lantai ${floor}: 2 ranjang susun, lemari, meja belajar, dan 2 kursi`;
}
