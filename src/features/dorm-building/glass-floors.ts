import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  type Material,
  MeshLambertMaterial,
} from "three";
import { boxesMesh } from "./boxes";
import {
  type Box,
  boxOf,
  CORRIDORS,
  DRYING_PLACES,
  FLOOR_HEIGHT,
  FLOORS,
  floorBase,
  glassPlacesOf,
  roomsOf,
  SHARED_PLACES,
  TOP_FLOOR,
} from "./floor-plan";
import { MODEL_COLOURS } from "./model-colours";

/** A material of a floor, and how solid it is once the floor stands. */
interface Fading {
  material: Material;
  solid: number;
  isLine: boolean;
}

export interface GlassFloor {
  floor: number;
  base: number;
  group: Group;
  fading: Fading[];
}

const SLAB = { height: 0.06, spare: 0.02 };
const APART = -0.05;

function edgesOf(boxes: readonly Box[]): BufferGeometry {
  const points: number[] = [];
  for (const [x, y, z, width, height, depth] of boxes) {
    const [x0, x1] = [x - width / 2, x + width / 2];
    const [y0, y1] = [y - height / 2, y + height / 2];
    const [z0, z1] = [z - depth / 2, z + depth / 2];
    for (const a of [x0, x1]) {
      for (const b of [y0, y1]) points.push(a, b, z0, a, b, z1);
      for (const c of [z0, z1]) points.push(a, y0, c, a, y1, c);
    }
    for (const b of [y0, y1]) {
      for (const c of [z0, z1]) points.push(x0, b, c, x1, b, c);
    }
  }
  const edges = new BufferGeometry();
  edges.setAttribute("position", new Float32BufferAttribute(points, 3));
  return edges;
}

function glassFloor(floor: number): GlassFloor {
  const base = floorBase(floor);
  const group = new Group();
  const fading: Fading[] = [];

  function add(
    boxes: readonly Box[],
    color: number,
    solid: number,
    depthWrite = true,
  ) {
    const material = new MeshLambertMaterial({
      color,
      transparent: true,
      opacity: 0,
      depthWrite,
    });
    fading.push({ material, solid, isLine: false });
    group.add(boxesMesh(boxes, material));
  }

  const slabs = [...roomsOf(floor), ...SHARED_PLACES, ...CORRIDORS].map(
    (place) => boxOf(place, base - SLAB.height, SLAB.height, SLAB.spare),
  );
  const rooms = glassPlacesOf(floor).map((place) =>
    boxOf(place, base, FLOOR_HEIGHT * 0.78, APART),
  );
  const shared = SHARED_PLACES.map((place) =>
    boxOf(place, base, FLOOR_HEIGHT * 0.76, APART),
  );
  add(slabs, MODEL_COLOURS.slab, 1);
  add(rooms, MODEL_COLOURS.room, 0.32, false);
  add(shared, MODEL_COLOURS.sharedPlace, 0.92);
  if (floor === TOP_FLOOR) {
    const drying = DRYING_PLACES.map((place) => boxOf(place, base, 0.2, APART));
    add(drying, MODEL_COLOURS.dryingPlace, 0.9);
  }
  const line = new LineBasicMaterial({
    color: MODEL_COLOURS.edge,
    transparent: true,
    opacity: 0,
  });
  fading.push({ material: line, solid: 0.85, isLine: true });
  group.add(new LineSegments(edgesOf(rooms), line));
  group.visible = false;
  return { floor, base, group, fading };
}

export function glassFloors(): GlassFloor[] {
  return [...FLOORS].reverse().map(glassFloor);
}
