import { daysAfter } from "@/academic-periods/days-after";
import { mondayOf } from "@/academic-periods/weekdays";
import type { DormId } from "@/dorms/dorms";

/** The dorms with the cleaning places of the BAM list, and daily duties. */
export const SAMPLE_DUTY_DORMS = [
  "dana_rakca",
  "cipta_bakti",
] as const satisfies readonly DormId[];

export type SampleDutyDorm = (typeof SAMPLE_DUTY_DORMS)[number];

/** A cleaning place of the BAM list, with the sample room it starts at. */
export interface SampleSector {
  room: string;
  name: string;
}

/**
 * The cleaning places of Dana Rakca and Cipta Bakti, in the words of the
 * BAM list, which its owner allowed to be public. One for each sample
 * room with residents: the place the list gives that room, else one of
 * its places for the same floor, and for floor 1, which has no room in
 * the list, places that are on floor 1.
 */
export const SAMPLE_SECTORS: Record<SampleDutyDorm, readonly SampleSector[]> = {
  dana_rakca: [
    { room: "101", name: "Ruang Makan Sektor 1" },
    { room: "102", name: "Ruang Makan Sektor 2" },
    {
      room: "201",
      name: "Koridor 223 s.d Koridor 232",
    },
    {
      room: "235",
      name: "Koridor Dekat Tangga Barat s.d Koridor 236 & Lantai Wastafel Luar Toilet Pojok",
    },
    {
      room: "236",
      name: "Koridor 239 s.d Area Depan Lift Umum, Pintu Lift Umum, Jendela Kaca, & Ruang Janitor",
    },
    {
      room: "334",
      name: "Koridor Dekat Tangga Barat s.d Koridor 336 & Lantai Wastafel Luar Toilet Pojok",
    },
    {
      room: "335",
      name: "Koridor 339 s.d Area Depan Lift Umum, Pintu Lift Umum, Jendela Kaca, & Ruang Janitor",
    },
    {
      room: "434",
      name: "Koridor Dekat Tangga Barat s.d Koridor 436 & Lantai Wastafel Luar Toilet Pojok",
    },
    {
      room: "435",
      name: "Koridor 439 s.d Area Depan Lift Umum, Pintu Lift Umum, Jendela Kaca, & Ruang Janitor",
    },
    { room: "534", name: "Koridor 523 s.d Koridor 532" },
    {
      room: "535",
      name: "Koridor Dekat Tangga Barat s.d Koridor 536 & Lantai Wastafel Luar Toilet Pojok",
    },
    {
      room: "634",
      name: "Koridor Dekat Tangga Barat s.d Koridor 636 & Lantai Wastafel Luar Toilet Pojok",
    },
    {
      room: "635",
      name: "Koridor 639 s.d Area Depan Lift Umum, Pintu Lift Umum, Jendela Kaca, & Ruang Janitor",
    },
    { room: "734", name: "Koridor 723 s.d Koridor 732" },
    {
      room: "735",
      name: "Koridor Dekat Tangga Barat s.d Koridor 736 & Lantai Wastafel Luar Toilet Pojok",
    },
    {
      room: "835",
      name: "Seluruh Area Ruang Mesin Cuci & Jemur (Bagian Kiri-Tengah)",
    },
    { room: "836", name: "Koridor 836 s.d. 832 & Area Depan Lift Barang" },
  ],
  cipta_bakti: [
    { room: "101", name: "Ruang Makan Sektor 1 & Lorong 112 s.d. 110" },
    { room: "102", name: "Ruang Makan Sektor 2" },
    { room: "201", name: "Koridor 201 s.d. 205 & Lantai Depan Lift" },
    { room: "212", name: "Shower Box Kamar Mandi Depan Lift CB2" },
    { room: "213", name: "Bilik Toilet Kamar Mandi Depan Lift CB2" },
    { room: "312", name: "Shower Box Kamar Mandi Depan Lift CB3" },
    { room: "313", name: "Bilik Toilet Kamar Mandi Depan Lift CB3" },
    { room: "413", name: "Bilik Toilet Kamar Mandi Depan Lift CB4" },
    { room: "414", name: "Lantai & Wastafel Kamar Mandi Depan Lift CB4" },
    { room: "512", name: "Bilik Toilet Kamar Mandi Depan Lift CB5" },
    { room: "513", name: "Lantai & Wastafel Kamar Mandi Depan Lift CB5" },
    { room: "612", name: "Bilik Toilet Kamar Mandi Depan Lift CB6" },
    { room: "613", name: "Lantai & Wastafel Kamar Mandi Depan Lift CB6" },
    {
      room: "712",
      name: "Kaca Ventilasi Depan Kamar 701, Depan Lift Umum, & Pintu Lift Umum",
    },
    { room: "713", name: "Shower Box Kamar Mandi Depan Lift CB7" },
    { room: "812", name: "Bilik Toilet Kamar Mandi Pojok CB8" },
    { room: "813", name: "Lantai & Wastafel Kamar Mandi Pojok CB8" },
  ],
};

/**
 * The places Wismantara starts with, as the prototype has them: they have
 * no floor and no room yet, so staff see what is still to be set.
 */
export const SAMPLE_PLACES_TO_SET = [
  "Lapangan Apel",
  "Ruang Komunal",
  "Ruang Mesin Cuci",
  "Kamar Mandi",
] as const;

export const SAMPLE_UNSET_DORMS = [
  "wismantara_putra",
  "wismantara_putri",
] as const satisfies readonly DormId[];

const DAYS_IN_WEEK = 7;

/** The Senin week 1 of the sample places starts: the week before today's. */
export function sampleTurnsStart(today: string): string {
  return daysAfter(mondayOf(today), -DAYS_IN_WEEK);
}
