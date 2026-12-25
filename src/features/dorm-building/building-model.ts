import {
  Group,
  LinearEncoding,
  type Material,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  type Object3D,
} from "three";
import {
  type GLTF,
  GLTFLoader,
} from "three/examples/jsm/loaders/GLTFLoader.js";

/** The parts of the model that lift off when the inside is shown. */
const LIFTING_PARTS = ["fasad", "atap"];

/** The outside of the building, with how solid each of its materials is. */
export interface Outside {
  shell: Group;
  site: Group;
  materials: { material: Material; solid: number }[];
}

function modelAddress(): string {
  return new URL("./building-model.bin", import.meta.url).href;
}

async function modelFile(): Promise<ArrayBuffer> {
  const response = await fetch(modelAddress());
  if (!response.ok || !response.body) {
    throw new Error(`The 3D model did not load: ${response.status}.`);
  }
  const unpacked = response.body.pipeThrough(new DecompressionStream("gzip"));
  return new Response(unpacked).arrayBuffer();
}

/*
 * The model file keeps every material as one that reflects light. The
 * building was drawn with plain ones, so its colours stay the same.
 */
function plainMaterial(material: Material): Material {
  if (!(material instanceof MeshStandardMaterial)) return material;
  if (material.map) material.map.encoding = LinearEncoding;
  return new MeshLambertMaterial({
    color: material.color,
    map: material.map,
    vertexColors: material.vertexColors,
    transparent: material.transparent,
    opacity: material.opacity,
    side: material.side,
    alphaTest: material.alphaTest,
  });
}

function materialsOf(part: Object3D): Material[] {
  const found: Material[] = [];
  part.traverse((object) => {
    if (object instanceof Mesh) found.push(...[object.material].flat());
  });
  return found;
}

function readModel(file: ArrayBuffer): Promise<GLTF> {
  return new Promise((resolve, reject) => {
    new GLTFLoader().parse(file, "", resolve, reject);
  });
}

export async function loadOutside(): Promise<Outside> {
  const file = await modelFile();
  const { scene } = await readModel(file);
  scene.traverse((object) => {
    if (object instanceof Mesh)
      object.material = plainMaterial(object.material);
  });
  const shell = new Group();
  const site = new Group();
  for (const part of [...scene.children]) {
    (LIFTING_PARTS.includes(part.name) ? shell : site).add(part);
  }
  const materials = materialsOf(shell).map((material) => {
    material.transparent = true;
    return { material, solid: material.opacity };
  });
  return { shell, site, materials };
}
