import type { DormId } from "@/dorms/dorms";
import { COMMANDER_ROOMS, type CommanderDorm } from "@/dorms/floor-commanders";
import type { CompanionDormId } from "@/features/dorm/companion-dorms";
import {
  type SampleStudent,
  sampleBirthDate,
  sampleBirthPlace,
  sampleReligion,
} from "./sample-students";

/*
 * Made-up people only. Every name is a mix of common given names and
 * family names, and every number is invented.
 */

const WOMEN = [
  "Anisa",
  "Bunga",
  "Cahya",
  "Dewi",
  "Erna",
  "Fitri",
  "Hana",
  "Laras",
  "Melati",
  "Novi",
  "Wening",
];
const MEN = ["Arya", "Bagas", "Candra", "Dani", "Edo", "Farhan"];
const FAMILIES = [
  "Wiratama",
  "Hasibuan",
  "Kartika",
  "Manurung",
  "Pradipta",
  "Sitompul",
  "Wardhana",
  "Yulianto",
];
/**
 * The program studi of the first years, taken in turn. D3 Pajak comes
 * three times and D3 Akuntansi once, so the one has enough students for
 * two kelompok pengasuhan and the other too few for a usual one.
 */
const PROGRAMS = [
  "D3 Pajak",
  "D3 Akuntansi",
  "D3 Kepabeanan dan Cukai",
  "Akuntansi Sektor Publik STR",
  "D3 Pajak",
  "D3 Kepabeanan dan Cukai",
  "D3 Pajak",
  "Akuntansi Sektor Publik STR",
];
const PROVINCES = ["Jawa Barat", "Jawa Tengah", "Sumatera Utara", "Bali"];
const ABROAD = "Luar negeri";
/** One student in this many is Pembibitan, and one more is Internasional. */
const SPECIAL_EVERY = 9;
const FIRST_NUMBER = 1001;
const CLASSES = 4;

function names(given: string[]): string[] {
  return given.flatMap((first) => FAMILIES.map((last) => `${first} ${last}`));
}

function firstYear(
  name: string,
  sex: SampleStudent["sex"],
  place: number,
  cohortYear: number,
): SampleStudent {
  const isSeedling = place % SPECIAL_EVERY === 0;
  const isInternational = place % SPECIAL_EVERY === 1;
  const year = String(cohortYear).slice(2);
  const province = PROVINCES[place % PROVINCES.length] ?? ABROAD;
  return {
    nim: `9900${year}${FIRST_NUMBER + place}`,
    name,
    studyProgram: PROGRAMS[place % PROGRAMS.length] ?? "D3 Pajak",
    entryPath: "regular",
    sex,
    religion: sampleReligion(place),
    birthDate: sampleBirthDate(place, cohortYear),
    birthPlace: sampleBirthPlace(place),
    cohortYear,
    className: `1-0${(place % CLASSES) + 1}`,
    province: isInternational ? ABROAD : province,
    isSeedling,
    isInternational,
  };
}

/**
 * Made-up students of one angkatan, so that the year in its first two
 * semesters fills the dorms: mostly Reguler, with some Pembibitan and
 * Internasional among them.
 */
export function sampleFirstYears(cohortYear: number): SampleStudent[] {
  const women = names(WOMEN).map((name) => ({ name, sex: "female" as const }));
  const men = names(MEN).map((name) => ({ name, sex: "male" as const }));
  return [...women, ...men].map(({ name, sex }, place) =>
    firstYear(name, sex, place, cohortYear),
  );
}

export interface SampleRoom {
  floor: number;
  number: string;
  capacity: number;
  /** How many residents the sample data puts in the room. */
  placed: number;
}

/** The rooms every dorm starts with: one full, some partly full, some empty. */
export const SAMPLE_ROOMS: SampleRoom[] = [
  { floor: 1, number: "101", capacity: 2, placed: 2 },
  { floor: 1, number: "102", capacity: 4, placed: 1 },
  { floor: 2, number: "201", capacity: 4, placed: 1 },
  { floor: 2, number: "202", capacity: 6, placed: 0 },
  { floor: 3, number: "301", capacity: 2, placed: 0 },
];

export interface SamplePlace {
  roomNumber: string;
  nim: string;
}

/**
 * Puts the first residents of a dorm, in NIM order, into the sample rooms.
 * The residents after those stay without a room.
 */
export function samplePlaces(nims: string[]): SamplePlace[] {
  const waiting = [...nims].sort();
  const places: SamplePlace[] = [];
  for (const room of SAMPLE_ROOMS) {
    for (const nim of waiting.splice(0, room.placed)) {
      places.push({ roomNumber: room.number, nim });
    }
  }
  return places;
}

/** The key of a sample room among the rooms of every dorm. */
export function sampleRoomKey(dorm: DormId, roomNumber: string): string {
  return `${dorm} ${roomNumber}`;
}

export interface SampleCompanion {
  /** The NIM of a sample student who does not live in a dorm. */
  nim: string;
  dorm: CompanionDormId;
  note: string | null;
  isActive: boolean;
}

/** The kakak pendamping the sample data starts with, none in a room yet. */
export const SAMPLE_COMPANIONS: SampleCompanion[] = [
  {
    nim: "9900230032",
    dorm: "cipta_bakti",
    note: "Pendamping lantai 1",
    isActive: true,
  },
  { nim: "9900220019", dorm: "dana_rakca", note: null, isActive: true },
  {
    nim: "9900230045",
    dorm: "dana_rakca",
    note: "Pendamping lantai 2",
    isActive: false,
  },
];

/** The dorm a sample student serves as an Aktif kakak pendamping, or null. */
export function sampleCompanionDorm(nim: string): CompanionDormId | null {
  const companion = SAMPLE_COMPANIONS.find((one) => one.nim === nim);
  if (!companion?.isActive) return null;
  return companion.dorm;
}

/** A resident of a dorm as the floor commander rooms are filled with them. */
export interface SampleResident {
  nim: string;
  isMuslim: boolean;
}

/** The number of the room after a room: 213 after 212. */
export function roomAfter(number: string): string {
  return String(Number(number) + 1);
}

/**
 * The rooms Dana Rakca and Cipta Bakti add for the floor commanders: on
 * each floor from 2 to 8, the start room and the room after it, which
 * the rotation reaches the next day.
 */
export function sampleCommanderRooms(dorm: CommanderDorm): SampleRoom[] {
  return COMMANDER_ROOMS[dorm].flatMap((number) => {
    const floor = Number(number.charAt(0));
    return [
      { floor, number, capacity: 4, placed: 1 },
      { floor, number: roomAfter(number), capacity: 4, placed: 2 },
    ];
  });
}

function takeFirst(
  waiting: SampleResident[],
  isMuslim: boolean,
): SampleResident {
  const place = waiting.findIndex((resident) => resident.isMuslim === isMuslim);
  const [taken] = place === -1 ? [] : waiting.splice(place, 1);
  if (!taken) {
    throw new Error(
      "A dorm has too few sample residents for the floor commanders.",
    );
  }
  return taken;
}

/**
 * Puts residents who have no room yet, in NIM order, into the floor
 * commander rooms: on each floor a Muslim one into the start room, and a
 * Muslim one and one of another Agama into the room after it, so
 * "Presensi lantai" lists more than its commander and leaves someone out,
 * and the next day the commander is in another room.
 */
export function sampleCommanderPlaces(
  dorm: CommanderDorm,
  unplaced: SampleResident[],
): SamplePlace[] {
  const waiting = [...unplaced].sort((a, b) => a.nim.localeCompare(b.nim));
  const places: SamplePlace[] = [];
  for (const [place, room] of sampleCommanderRooms(dorm).entries()) {
    const isCommanderRoom = place % 2 === 0;
    const kinds = isCommanderRoom ? [true] : [true, false];
    for (const isMuslim of kinds) {
      const { nim } = takeFirst(waiting, isMuslim);
      places.push({ roomNumber: room.number, nim });
    }
  }
  return places;
}

/**
 * The room whose first resident, by NIM, holds BAM - Kordum in each dorm
 * with floor commanders: a room of every dorm, so Kordum lives in the
 * dorm whose floors they may change and fill.
 */
export const SAMPLE_KORDUM_ROOM = "101";
