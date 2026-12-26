import {
  type Box,
  CORRIDORS,
  floorBase,
  middleOf,
  type Place,
  roomsOf,
  sizeOf,
} from "./floor-plan";

/*
 * What stands in a room, from photos of a real one: two bunk beds, a
 * wardrobe, a desk, two chairs and four residents. The residents are
 * figures, the same in every room: none stands for a person.
 */

export const FURNITURE = [
  "frame",
  "mattress",
  "panel",
  "wardrobe",
  "deskTop",
  "deskBody",
  "chair",
  "chairLeg",
] as const;
export type Furniture = (typeof FURNITURE)[number];

export interface Figure {
  x: number;
  y: number;
  z: number;
  /** Which of the four of the room. */
  bed: number;
}

export interface Interior {
  boxes: Map<Furniture, Box[]>;
  figures: Figure[];
}

/** A size of a thing: across the room, along it, and its height. */
type Size = readonly [across: number, along: number, height: number];

const WALL = 0.09;
const NEAR_CORRIDOR = 16;
const LARGE_ROOM = { length: 1.12, width: 0.72 };
const BED = { length: 0.56, width: 0.26 };

function overlap(a0: number, a1: number, b0: number, b1: number): number {
  return Math.min(a1, b1) - Math.max(a0, b0);
}

/** Whether a corridor runs along the low or the high end of a room. */
function opensAt(end: "low" | "high", place: Place, isDeep: boolean): boolean {
  const [left, top, right, bottom] = place;
  return CORRIDORS.some(([cLeft, cTop, cRight, cBottom]) => {
    if (isDeep) {
      const gap = end === "low" ? cBottom - top : cTop - bottom;
      const shared = overlap(cLeft, cRight, left, right);
      return Math.abs(gap) <= NEAR_CORRIDOR && shared >= 0.4 * (right - left);
    }
    const gap = end === "low" ? cRight - left : cLeft - right;
    const shared = overlap(cTop, cBottom, top, bottom);
    return Math.abs(gap) <= NEAR_CORRIDOR && shared >= 0.4 * (bottom - top);
  });
}

/** The end of a room with its door: 1 for the high end, -1 for the low. */
function doorEndOf(place: Place, isDeep: boolean): 1 | -1 {
  const low = opensAt("low", place, isDeep);
  const high = opensAt("high", place, isDeep);
  if (high && !low) return 1;
  if (low && !high) return -1;
  const { x, z } = middleOf(place);
  return (isDeep ? z : x) > 0 ? -1 : 1;
}

/** Puts the things of one room in place, measured from the room's middle. */
class RoomFiller {
  readonly halfWidth: number;
  readonly halfLength: number;
  private readonly isDeep: boolean;
  private readonly middle: { x: number; z: number };
  private readonly doorEnd: 1 | -1;

  constructor(
    place: Place,
    private readonly base: number,
    private readonly interior: Interior,
  ) {
    const { width, depth } = sizeOf(place);
    this.isDeep = depth >= width;
    this.halfWidth = ((this.isDeep ? width : depth) - WALL) / 2;
    this.halfLength = ((this.isDeep ? depth : width) - WALL) / 2;
    this.middle = middleOf(place);
    this.doorEnd = doorEndOf(place, this.isDeep);
  }

  put(kind: Furniture, across: number, along: number, y: number, size: Size) {
    const [sizeAcross, sizeAlong, height] = size;
    const { x, z } = this.middle;
    const box: Box = this.isDeep
      ? [x + across, this.base + y, z + along, sizeAcross, height, sizeAlong]
      : [x + along, this.base + y, z + across, sizeAlong, height, sizeAcross];
    const boxes = this.interior.boxes.get(kind) ?? [];
    boxes.push(box);
    this.interior.boxes.set(kind, boxes);
  }

  /** As `put`, seen from the door: to the right, and how far inside. */
  putFromDoor(
    kind: Furniture,
    right: number,
    inside: number,
    y: number,
    size: Size,
  ) {
    const [across, along] = this.fromDoor(right, inside);
    this.put(kind, across, along, y, size);
  }

  stand(figures: readonly (readonly [across: number, along: number])[]) {
    const { x, z } = this.middle;
    figures.forEach(([across, along], bed) => {
      this.interior.figures.push({
        x: x + (this.isDeep ? across : along),
        y: this.base,
        z: z + (this.isDeep ? along : across),
        bed,
      });
    });
  }

  fromDoor(right: number, inside: number): readonly [number, number] {
    const side = -this.doorEnd * (this.isDeep ? 1 : -1);
    return [side * right, this.doorEnd * (this.halfLength - inside)];
  }

  /** A bunk bed, its length across the room or along it. */
  bunkBed(
    right: number,
    inside: number,
    lies: "across" | "along",
    length: number,
  ) {
    const isAcross = lies === "across";
    const across = isAcross ? length : BED.width;
    const along = isAcross ? BED.width : length;
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) {
        const postRight = right + i * (across / 2 - 0.012);
        const postInside = inside + j * (along / 2 - 0.012);
        this.putFromDoor(
          "frame",
          postRight,
          postInside,
          0.28,
          [0.024, 0.024, 0.56],
        );
      }
    }
    for (const y of [0.085, 0.355]) {
      this.putFromDoor("frame", right, inside, y, [across, along, 0.015]);
      this.putFromDoor("mattress", right, inside, y + 0.025, [
        across - 0.03,
        along - 0.03,
        0.05,
      ]);
    }
    for (const end of [-1, 1]) {
      if (isAcross) {
        const edge = right + end * (across / 2 - 0.007);
        this.putFromDoor("panel", edge, inside, 0.3, [0.014, along, 0.4]);
      } else {
        const edge = inside + end * (along / 2 - 0.007);
        this.putFromDoor("panel", right, edge, 0.3, [across, 0.014, 0.4]);
      }
    }
  }
}

function fillLargeRoom(room: RoomFiller) {
  const { halfWidth, halfLength } = room;
  const length = halfLength * 2;
  const bed = Math.min(BED.length, halfWidth * 2 - 0.24);
  const bedMiddle = -halfWidth + 0.01 + bed / 2;
  room.bunkBed(bedMiddle, 0.14, "across", bed);
  room.bunkBed(bedMiddle, length - 0.14, "across", bed);
  const half = length / 2;
  room.putFromDoor(
    "wardrobe",
    -halfWidth + 0.09,
    half,
    0.27,
    [0.16, 0.3, 0.54],
  );
  const desk = halfWidth - 0.11;
  room.putFromDoor("deskTop", desk, half, 0.25, [0.2, 0.48, 0.03]);
  room.putFromDoor("deskBody", desk, half, 0.12, [0.18, 0.44, 0.22]);
  for (const inside of [half - 0.12, half + 0.12]) {
    const seat = halfWidth - 0.31;
    room.putFromDoor("chair", seat, inside, 0.14, [0.12, 0.12, 0.03]);
    room.putFromDoor(
      "chair",
      halfWidth - 0.38,
      inside,
      0.23,
      [0.02, 0.12, 0.15],
    );
    room.putFromDoor("chairLeg", seat, inside, 0.065, [0.07, 0.07, 0.12]);
  }
  room.stand([
    room.fromDoor(-0.07, half - 0.2),
    room.fromDoor(-0.07, half + 0.2),
    room.fromDoor(desk, 0.13),
    room.fromDoor(desk, length - 0.13),
  ]);
}

function fillSmallRoom(room: RoomFiller) {
  const { halfWidth, halfLength } = room;
  room.bunkBed(-halfWidth + 0.15, 0.04, "along", BED.length);
  room.bunkBed(halfWidth - 0.15, 0.04, "along", BED.length);
  room.put("wardrobe", 0, halfLength - 0.09, 0.27, [0.2, 0.13, 0.54]);
  const desk = -halfLength + 0.12;
  room.put("deskTop", 0, desk, 0.25, [0.42, 0.18, 0.03]);
  room.put("deskBody", 0, desk, 0.12, [0.4, 0.16, 0.22]);
  for (const across of [-0.1, 0.1]) {
    const seat = -halfLength + 0.29;
    room.put("chair", across, seat, 0.14, [0.11, 0.11, 0.03]);
    room.put("chairLeg", across, seat, 0.065, [0.07, 0.07, 0.12]);
  }
  room.stand([
    [0, 0],
    [0, 0.17],
    [-0.06, -0.17],
    [0.06, 0.09],
  ]);
}

/** Everything that stands in the rooms of a floor; nothing on floor 1. */
export function interiorOf(floor: number): Interior {
  const interior: Interior = { boxes: new Map(), figures: [] };
  if (floor === 1) return interior;
  for (const place of roomsOf(floor)) {
    const room = new RoomFiller(place, floorBase(floor), interior);
    const isLarge =
      room.halfLength * 2 >= LARGE_ROOM.length &&
      room.halfWidth * 2 >= LARGE_ROOM.width;
    if (isLarge) fillLargeRoom(room);
    else fillSmallRoom(room);
  }
  return interior;
}
