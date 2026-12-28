/*
 * The fixed lists and words of the asset damage reports. Read by the
 * form in the browser, so nothing here may take from the database code.
 */

export const DAMAGE_ADDRESS = "/asrama/rusak";

/** The part of the file storage that keeps the photos of damage and repair. */
export const DAMAGE_PHOTO_FOLDER = "damage-photos";

export const DAMAGE_PHOTO_FILE_NAMES = {
  damage: "foto-kerusakan.jpg",
  repair: "foto-perbaikan.jpg",
} as const;

export const DAMAGE_PHOTO_SIDES = ["damage", "repair"] as const;

export const DAMAGE_STATUSES = ["open", "repaired", "cancelled"] as const;
export type DamageStatus = (typeof DAMAGE_STATUSES)[number];

export const DAMAGE_STATUS_WORDS: Record<DamageStatus, string> = {
  open: "Rusak",
  repaired: "Selesai",
  cancelled: "Dibatalkan",
};

export const DAMAGE_LEVELS = ["minor", "moderate", "severe"] as const;
export type DamageLevel = (typeof DAMAGE_LEVELS)[number];

export const DAMAGE_LEVEL_WORDS: Record<
  DamageLevel,
  { name: string; description: string }
> = {
  minor: {
    name: "Ringan",
    description: "Masih bisa dipakai. Perbaikan bisa dijadwalkan.",
  },
  moderate: {
    name: "Sedang",
    description:
      "Fungsinya terganggu dan mengganggu penghuni, tapi tidak berbahaya. Perlu segera diperbaiki.",
  },
  severe: {
    name: "Berat",
    description:
      "Tidak bisa dipakai sama sekali atau membahayakan penghuni. Tangani secepatnya.",
  },
};

export const OTHER_ASSET = "Lainnya";

export const DAMAGE_ASSETS = [
  "Plafon",
  "Dinding / cat",
  "Lantai / keramik",
  "Pintu",
  "Kunci / gagang pintu",
  "Jendela / kaca",
  "Lampu",
  "Stop kontak / saklar",
  "AC",
  "Kran / wastafel",
  "Kloset / shower",
  "Saluran air / bocor",
  "Lemari",
  "Kasur / ranjang",
  "Meja / kursi",
  "Lift",
  "Tangga / pegangan",
  "Jaringan / CCTV",
  OTHER_ASSET,
] as const;

export const OUTSIDE_AREAS = [
  "Lapangan apel",
  "Parkiran",
  "Pos satpam",
  "Ruang genset",
  "Rumah filter & pompa air",
  "Pintu septic tank",
  "Tempat pembuangan sampah",
  "Taman / halaman",
  "Jalan masuk asrama",
] as const;

export const PLACE_KINDS = ["room", "in_front", "shared", "outside"] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];

/** The places a floor offers; the outside areas are picked instead of a floor. */
export const FLOOR_PLACE_WORDS: Record<
  Exclude<PlaceKind, "outside">,
  string
> = {
  room: "Di dalam kamar",
  in_front: "Di depan kamar",
  shared: "Area bersama",
};

/** The value of the floor list for a place outside the building. */
export const OUTSIDE_FLOOR = "outside";

export const NOTE_MAX = 300;
export const NAME_MIN = 2;
export const NAME_MAX = 60;

export interface Place {
  floor: number | null;
  placeKind: PlaceKind;
  placeName: string;
}

/** Where a damage is, as the screens say it. */
export function placeWords({ floor, placeKind, placeName }: Place): string {
  if (placeKind === "outside") return `Luar gedung, ${placeName}`;
  if (placeKind === "room") return `Lantai ${floor}, kamar ${placeName}`;
  if (placeKind === "in_front") {
    return `Lantai ${floor}, depan kamar ${placeName}`;
  }
  return `Lantai ${floor}, ${placeName}`;
}

export const DAMAGE_NOT_ALLOWED = {
  ok: false,
  error: "Anda tidak berhak melakukan ini.",
} as const;
export const DAMAGE_NOT_A_RESIDENT = {
  ok: false,
  error: "Hanya penghuni asrama yang dapat melaporkan kerusakan.",
} as const;
export const DAMAGE_NOT_FOUND = {
  ok: false,
  error: "Laporan tidak ditemukan. Muat ulang halaman.",
} as const;
export const NO_DAMAGE_PHOTO_STORAGE = {
  ok: false,
  error:
    "Penyimpanan foto belum aktif, jadi laporan tidak disimpan. Hubungi Pengelola Asrama.",
} as const;
export const DAMAGE_SENT = "Laporan kerusakan terkirim.";

export const DAMAGE_REPAIRED = "Laporan ditutup sebagai Selesai.";
export const DAMAGE_CANCELLED = "Laporan dibatalkan.";
export const DAMAGE_CLOSED = {
  ok: false,
  error: "Laporan ini sudah selesai atau dibatalkan. Muat ulang halaman.",
} as const;

export function alreadyOpenWords(
  asset: string,
  place: Place,
  reporter: string,
  when: string,
): string {
  return `${asset} di ${placeWords(place)} sudah dilaporkan ${reporter} pada ${when} dan belum selesai. Lihat di daftar kerusakan.`;
}
