import { BoxGeometry, InstancedMesh, type Material, Object3D } from "three";
import type { Box } from "./floor-plan";

/** Many boxes of one material, drawn in one go. */
export function boxesMesh(
  boxes: readonly Box[],
  material: Material,
): InstancedMesh {
  const mesh = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    material,
    boxes.length,
  );
  const place = new Object3D();
  boxes.forEach(([x, y, z, width, height, depth], index) => {
    place.position.set(x, y, z);
    place.scale.set(width, height, depth);
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
  });
  return mesh;
}
