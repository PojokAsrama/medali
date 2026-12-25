/*
 * The floors of the dorm building, as on its official plan: every place is
 * [left, top, right, bottom] in points of the plan, 100 points to one unit
 * of the 3D model.
 */
export type Place = readonly [
  left: number,
  top: number,
  right: number,
  bottom: number,
];

/** A box of the 3D model: its middle, then its sizes, each as x, y, z. */
export type Box = readonly [
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
];

const UNITS_PER_POINT = 1 / 100;
const PLAN_MIDDLE = { x: 1020, z: 770 };

export const FLOOR_HEIGHT = 0.92;
export const TOP_FLOOR = 8;
export const BUILDING_HEIGHT = TOP_FLOOR * FLOOR_HEIGHT;
/** From the top down, as the floors stand. */
export const FLOORS = [8, 7, 6, 5, 4, 3, 2, 1] as const;

/** The rooms of floor 2 to 7, by the last two digits of their number. */
const ROOMS: readonly (readonly [number, Place])[] = [
  [33, [388, 283, 478, 425]],
  [34, [483, 283, 578, 425]],
  [35, [583, 283, 676, 425]],
  [37, [680, 283, 775, 425]],
  [39, [780, 283, 870, 425]],
  [43, [1285, 285, 1372, 420]],
  [44, [1377, 285, 1467, 420]],
  [36, [675, 455, 770, 585]],
  [38, [773, 455, 868, 585]],
  [40, [1087, 455, 1178, 585]],
  [41, [1181, 455, 1272, 585]],
  [42, [1275, 455, 1370, 585]],
  [32, [292, 452, 420, 530]],
  [31, [292, 535, 420, 615]],
  [30, [292, 620, 420, 700]],
  [28, [292, 705, 420, 785]],
  [26, [292, 790, 420, 870]],
  [24, [292, 875, 420, 955]],
  [22, [292, 960, 420, 1040]],
  [21, [292, 1045, 420, 1125]],
  [20, [292, 1130, 420, 1205]],
  [29, [470, 620, 630, 705]],
  [27, [470, 710, 630, 790]],
  [25, [470, 793, 630, 872]],
  [23, [470, 875, 630, 960]],
  [16, [668, 1003, 762, 1140]],
  [14, [765, 1003, 860, 1140]],
  [12, [862, 1003, 957, 1140]],
  [10, [960, 1003, 1053, 1140]],
  [8, [1056, 1003, 1150, 1140]],
  [6, [1152, 1003, 1245, 1140]],
  [2, [1648, 1008, 1742, 1148]],
  [19, [468, 1182, 565, 1325]],
  [18, [567, 1182, 662, 1325]],
  [17, [664, 1182, 760, 1325]],
  [15, [762, 1182, 857, 1325]],
  [13, [860, 1182, 955, 1325]],
  [11, [958, 1182, 1052, 1325]],
  [9, [1055, 1182, 1148, 1325]],
  [7, [1150, 1182, 1245, 1325]],
  [5, [1452, 1182, 1543, 1325]],
  [4, [1546, 1182, 1640, 1325]],
  [3, [1643, 1182, 1735, 1325]],
  [1, [1738, 1182, 1832, 1325]],
];

/** Places on floor 8 where other floors have rooms: laundry is dried there. */
const DRIED_LAUNDRY_ROOMS = [15, 17, 18, 19, 28, 30, 31, 32];
export const DRYING_PLACES: readonly Place[] = [
  [468, 1182, 857, 1325],
  [292, 452, 420, 785],
];

/** Stairs, lift lobbies and toilets, on every floor. */
export const SHARED_PLACES: readonly Place[] = [
  [272, 205, 392, 400],
  [950, 268, 1088, 410],
  [1185, 280, 1278, 415],
  [480, 440, 630, 595],
  [872, 455, 1085, 588],
  [478, 968, 625, 1138],
  [1318, 1003, 1455, 1148],
  [1470, 1005, 1645, 1148],
  [1250, 1190, 1450, 1325],
  [198, 1205, 420, 1335],
];

export const CORRIDORS: readonly Place[] = [
  [420, 1140, 1832, 1182],
  [420, 425, 470, 1182],
  [388, 425, 1467, 455],
  [630, 585, 1087, 610],
  [1245, 1140, 1455, 1182],
  [392, 205, 950, 283],
  [1088, 268, 1185, 285],
];

/** The halls of floor 1, which has no rooms. */
const GROUND_HALLS: readonly Place[] = [
  [292, 452, 420, 1205],
  [470, 620, 630, 960],
  [392, 283, 948, 425],
  [1285, 285, 1467, 420],
  [1050, 1182, 1248, 1325],
  [1452, 1182, 1832, 1325],
];

const SAMPLE_ROOM = 10;

const TOP_ROOMS = ROOMS.filter(
  ([number]) => !DRIED_LAUNDRY_ROOMS.includes(number),
);

function numberedRoomsOf(floor: number) {
  return floor === TOP_FLOOR ? TOP_ROOMS : ROOMS;
}

export function roomsOf(floor: number): Place[] {
  return numberedRoomsOf(floor).map(([, place]) => place);
}

/** What stands behind glass on a floor: its rooms, or the halls of floor 1. */
export function glassPlacesOf(floor: number): readonly Place[] {
  return floor === 1 ? GROUND_HALLS : roomsOf(floor);
}

/** The room "Masuk kamar" shows, which every floor with rooms has. */
export function sampleRoomOf(floor: number): Place {
  const rooms = numberedRoomsOf(floor);
  const room = rooms.find(([number]) => number === SAMPLE_ROOM) ?? rooms[0];
  if (!room) throw new Error(`Floor ${floor} has no room.`);
  return room[1];
}

export function floorBase(floor: number): number {
  return (floor - 1) * FLOOR_HEIGHT;
}

/** Where the middle of a place lies in the 3D model. */
export function middleOf([left, top, right, bottom]: Place) {
  return {
    x: ((left + right) / 2 - PLAN_MIDDLE.x) * UNITS_PER_POINT,
    z: ((top + bottom) / 2 - PLAN_MIDDLE.z) * UNITS_PER_POINT,
  };
}

export function sizeOf([left, top, right, bottom]: Place) {
  return {
    width: (right - left) * UNITS_PER_POINT,
    depth: (bottom - top) * UNITS_PER_POINT,
  };
}

/** A place as a box standing on `base`, made wider by `spare`. */
export function boxOf(
  place: Place,
  base: number,
  height: number,
  spare: number,
): Box {
  const { x, z } = middleOf(place);
  const { width, depth } = sizeOf(place);
  return [x, base + height / 2, z, width + spare, height, depth + spare];
}
