import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
} from "three";
import { BUILDING_HEIGHT, middleOf, type Place, sizeOf } from "./floor-plan";
import { MODEL_COLOURS } from "./model-colours";

const WHOLE_SITE: Place = [198, 205, 1832, 1440];
const SPARKS = 420;
const SPARKS_TOP = BUILDING_HEIGHT + 2.5;
const SPARK_SPEED = 1.6;

/** The sheet of light and the sparks that raise the floors one by one. */
export class ScanEffect {
  readonly group = new Group();
  private readonly sheet = new Group();
  private readonly sparks: Points;
  private readonly sparkLook: PointsMaterial;
  private readonly heights: BufferAttribute;
  private readonly speeds = Float32Array.from(
    { length: SPARKS },
    () => 0.5 + Math.random(),
  );

  constructor() {
    const middle = middleOf(WHOLE_SITE);
    const size = sizeOf(WHOLE_SITE);
    const width = size.width + 0.5;
    const depth = size.depth + 0.5;
    const slab = new BoxGeometry(width, 0.015, depth);
    const light = new MeshBasicMaterial({
      color: MODEL_COLOURS.scan,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    const edge = new LineBasicMaterial({ color: MODEL_COLOURS.scanEdge });
    this.sheet.add(
      new Mesh(slab, light),
      new LineSegments(new EdgesGeometry(slab), edge),
    );
    this.sheet.position.set(middle.x, 0, middle.z);

    const places = new Float32Array(SPARKS * 3);
    for (let spark = 0; spark < SPARKS; spark += 1) {
      places.set(
        [
          middle.x + (Math.random() - 0.5) * (width + 1.5),
          Math.random() * SPARKS_TOP,
          middle.z + (Math.random() - 0.5) * (depth + 1.5),
        ],
        spark * 3,
      );
    }
    this.heights = new BufferAttribute(places, 3);
    const cloud = new BufferGeometry();
    cloud.setAttribute("position", this.heights);
    this.sparkLook = new PointsMaterial({
      color: MODEL_COLOURS.spark,
      size: 0.07,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.sparks = new Points(cloud, this.sparkLook);
    this.group.add(this.sheet, this.sparks);
  }

  /** `opened` runs from 0, seen from outside, to 1, all floors standing. */
  show(opened: number, scanned: number, height: number) {
    this.sheet.visible = scanned > 0 && scanned < 1;
    this.sheet.position.y = height;
    this.sparks.visible = opened > 0.02 && opened < 0.98;
    this.sparkLook.opacity = Math.sin(Math.PI * opened) * 0.8;
  }

  move(seconds: number) {
    if (!this.sparks.visible) return;
    this.speeds.forEach((speed, spark) => {
      const risen = this.heights.getY(spark) + seconds * SPARK_SPEED * speed;
      this.heights.setY(spark, risen > SPARKS_TOP ? risen - SPARKS_TOP : risen);
    });
    this.heights.needsUpdate = true;
  }
}
