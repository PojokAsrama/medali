import {
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  SphereGeometry,
} from "three";
import { boxesMesh } from "./boxes";
import { type Figure, FURNITURE, interiorOf } from "./furniture";
import { CLOTHES, FURNITURE_COLOURS, MODEL_COLOURS } from "./model-colours";

function figuresGroup(figures: readonly Figure[]): Group {
  const bodies = new InstancedMesh(
    new CylinderGeometry(0.042, 0.036, 0.24, 10),
    new MeshLambertMaterial({ color: MODEL_COLOURS.clothesBase }),
    figures.length,
  );
  const heads = new InstancedMesh(
    new SphereGeometry(0.042, 12, 10),
    new MeshLambertMaterial({ color: MODEL_COLOURS.skin }),
    figures.length,
  );
  const place = new Object3D();
  figures.forEach(({ x, y, z, bed }, index) => {
    place.position.set(x, y + 0.14, z);
    place.updateMatrix();
    bodies.setMatrixAt(index, place.matrix);
    bodies.setColorAt(index, new Color(CLOTHES[bed % CLOTHES.length]));
    place.position.set(x, y + 0.31, z);
    place.updateMatrix();
    heads.setMatrixAt(index, place.matrix);
  });
  return new Group().add(bodies, heads);
}

/** What stands in the rooms of one floor, with its figures. */
export function furnishedFloor(floor: number): Group {
  const { boxes, figures } = interiorOf(floor);
  const group = figuresGroup(figures);
  for (const kind of FURNITURE) {
    const color = FURNITURE_COLOURS[kind];
    const material = new MeshLambertMaterial({ color });
    group.add(boxesMesh(boxes.get(kind) ?? [], material));
  }
  group.visible = false;
  return group;
}
