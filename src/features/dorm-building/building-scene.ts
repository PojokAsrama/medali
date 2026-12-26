import {
  DirectionalLight,
  GridHelper,
  type Group,
  HemisphereLight,
  type Material,
  Mesh,
  MeshLambertMaterial,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Texture,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { loadOutside, type Outside } from "./building-model";
import {
  type BuildingMode,
  floorWords,
  OUTSIDE_WORDS,
  risingWords,
  roomWords,
} from "./building-words";
import { floorBase, middleOf, sampleRoomOf, TOP_FLOOR } from "./floor-plan";
import { furnishedFloor } from "./furnished-floor";
import { glassFloors } from "./glass-floors";
import { MODEL_COLOURS } from "./model-colours";
import {
  clearnessOf,
  floorAt,
  openedAfter,
  risingFloor,
  scanAt,
  shellAt,
} from "./opening";
import { ScanEffect } from "./scan-effect";

interface View {
  from: Vector3;
  at: Vector3;
}

const HOME: View = {
  from: new Vector3(-21.7, 16.6, -36),
  at: new Vector3(-1.5, 2, 2),
};
/** Seconds the picture keeps being drawn after the last touch. */
const SETTLES_IN = 1.5;
const LONGEST_FRAME = 0.05;
const SHARPEST = 2;

function lights(): Object3D[] {
  const sun = new DirectionalLight(MODEL_COLOURS.sun, 0.8);
  sun.position.set(-8, 20, -14);
  const fill = new DirectionalLight(MODEL_COLOURS.fill, 0.22);
  fill.position.set(12, 6, 10);
  const sky = new HemisphereLight(
    MODEL_COLOURS.sky,
    MODEL_COLOURS.skyBelow,
    0.72,
  );
  return [sky, sun, fill];
}

function ground(): Object3D[] {
  const plane = new Mesh(
    new PlaneGeometry(60, 60),
    new MeshLambertMaterial({ color: MODEL_COLOURS.ground }),
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = -0.02;
  const line = MODEL_COLOURS.groundLine;
  const grid = new GridHelper(60, 60, line, line);
  grid.position.y = -0.015;
  return [plane, grid];
}

function freeMaterial(material: Material) {
  for (const value of Object.values(material)) {
    if (value instanceof Texture) value.dispose();
  }
  material.dispose();
}

/** Gives back what the graphics card holds for everything in the scene. */
function freeAll(scene: Scene) {
  scene.traverse((object) => {
    const drawn = object as Partial<Mesh>;
    drawn.geometry?.dispose();
    for (const material of [drawn.material ?? []].flat()) {
      freeMaterial(material);
    }
  });
}

/**
 * The 3D building of the BAM profile web, drawn into a picture of its own
 * inside `host`. It draws only while it is in view and something moves.
 */
export class BuildingScene {
  private readonly canvas = document.createElement("canvas");
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(36, 1, 0.1, 300);
  private readonly controls: OrbitControls;
  private readonly floors = glassFloors();
  private readonly effect = new ScanEffect();
  private readonly furnished = new Map<number, Group>();
  private readonly sizes: ResizeObserver;
  private readonly inView: IntersectionObserver;
  private outside: Outside | null = null;
  private opened = 0;
  private target = 0;
  private floor: number = TOP_FLOOR;
  private flight: View | null = null;
  private isVisible = false;
  private isSized = false;
  private isClosed = false;
  private isInRoom = false;
  private frame = 0;
  private lastDrawn = 0;
  private still = 0;

  /** Throws on a device that cannot show 3D. */
  constructor(
    private readonly host: HTMLElement,
    private readonly movesByItself: boolean,
    private readonly say: (words: string) => void,
  ) {
    this.renderer = new WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
    });
    this.controls = this.madeControls();
    this.scene.add(...lights(), ...ground(), this.effect.group);
    for (const { group } of this.floors) this.scene.add(group);
    for (const event of ["pointerdown", "pointermove", "wheel", "touchmove"]) {
      this.canvas.addEventListener(event, this.wake, { passive: true });
    }
    // The canvas keeps a turn that is let go outside it: without this, the
    // box around it would take that for a press outside, and close.
    this.canvas.addEventListener("pointerdown", (event) =>
      this.canvas.setPointerCapture(event.pointerId),
    );
    this.sizes = new ResizeObserver(() => this.fit());
    this.sizes.observe(host);
    this.inView = new IntersectionObserver(
      ([entry]) => {
        this.isVisible = entry?.isIntersecting ?? false;
        this.wake();
      },
      { threshold: 0.05 },
    );
    this.inView.observe(host);
    this.showOpening();
  }

  /** Brings in the outside of the building; fails when it cannot load. */
  async load() {
    const outside = await loadOutside();
    this.scene.add(outside.shell, outside.site);
    if (this.isClosed) {
      freeAll(this.scene);
      return;
    }
    this.outside = outside;
    // Only now, so the picture behind it shows until the building is there.
    this.host.append(this.canvas);
    this.showOpening();
    this.sayWhatShows();
    this.wake();
  }

  setMode(mode: BuildingMode) {
    this.isInRoom = false;
    this.target = mode === "inside" ? 1 : 0;
    this.controls.autoRotate = mode === "outside" && this.movesByItself;
    if (mode === "inside") {
      this.furnish(this.floor);
      const base = floorBase(this.floor);
      this.flight = this.farEnough({
        from: new Vector3(-9, base + 8.42, -12.5),
        at: new Vector3(0, base, 0.4),
      });
    } else {
      this.flight = this.farEnough(HOME);
    }
    if (!this.movesByItself) this.arrive();
    this.wake();
  }

  setFloor(floor: number) {
    this.floor = floor;
    this.isInRoom = false;
    this.furnish(floor);
    const base = floorBase(floor);
    this.flight = this.farEnough({
      from: new Vector3(-8.5, base + 8, -11.5),
      at: new Vector3(0, base, 0.4),
    });
    this.showOpening();
    this.sayWhatShows();
    this.wake();
  }

  /** Goes into a room of the chosen floor, which must have rooms. */
  enterRoom() {
    const { x, z } = middleOf(sampleRoomOf(this.floor));
    const base = floorBase(this.floor);
    this.flight = {
      from: new Vector3(x - 0.9, base + 1.25, z - 1.25),
      at: new Vector3(x, base + 0.2, z),
    };
    this.isInRoom = true;
    this.sayWhatShows();
    this.wake();
  }

  close() {
    this.isClosed = true;
    cancelAnimationFrame(this.frame);
    this.sizes.disconnect();
    this.inView.disconnect();
    this.controls.dispose();
    freeAll(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }

  private madeControls(): OrbitControls {
    const controls = new OrbitControls(this.camera, this.canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = 1.42;
    controls.minDistance = 2.2;
    controls.maxDistance = 64;
    controls.enablePan = false;
    controls.autoRotate = this.movesByItself;
    controls.autoRotateSpeed = 0.9;
    controls.target.copy(HOME.at);
    controls.addEventListener("start", () => {
      this.flight = null;
      controls.autoRotate = false;
      this.wake();
    });
    return controls;
  }

  /** A view moved back on a narrow picture, so the whole building fits. */
  private farEnough({ from, at }: View): View {
    const back = Math.max(1, 1.25 / this.camera.aspect);
    return {
      from: at.clone().add(from.clone().sub(at).multiplyScalar(back)),
      at: at.clone(),
    };
  }

  /** On a device that asks for less movement, shows the end at once. */
  private arrive() {
    this.opened = this.target;
    this.showOpening();
    this.sayWhatShows();
  }

  private furnish(floor: number) {
    if (floor === 1 || this.furnished.has(floor)) return;
    const group = furnishedFloor(floor);
    this.furnished.set(floor, group);
    this.scene.add(group);
  }

  private showOpening() {
    const { opened } = this;
    const scan = scanAt(opened);
    this.showShell();
    for (const { floor, base, group, fading } of this.floors) {
      const stands = floorAt(base, scan.height);
      const clearness = clearnessOf(floor, this.floor, opened);
      group.visible = stands.isShown;
      for (const { material, solid, isLine } of fading) {
        const risen = isLine ? stands.lines : stands.rooms;
        material.opacity = solid * risen * clearness;
      }
    }
    for (const [floor, group] of this.furnished) {
      group.visible = opened > 0.99 && floor === this.floor;
    }
    this.effect.show(opened, scan.done, scan.height);
    if (scan.done > 0 && scan.done < 1) {
      this.say(risingWords(risingFloor(scan.height)));
    }
  }

  private showShell() {
    if (!this.outside) return;
    const { shell, materials } = this.outside;
    const { height, solid } = shellAt(this.opened);
    shell.position.y = height;
    shell.visible = solid > 0.01;
    for (const entry of materials) {
      entry.material.opacity = entry.solid * solid;
      entry.material.depthWrite = solid > 0.5;
    }
  }

  private sayWhatShows() {
    if (!this.outside) return;
    if (this.opened === 0) this.say(OUTSIDE_WORDS);
    else if (this.opened === 1) {
      this.say(this.isInRoom ? roomWords(this.floor) : floorWords(this.floor));
    }
  }

  private fit() {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, SHARPEST));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    if (!this.isSized) {
      this.isSized = true;
      this.camera.position.copy(this.farEnough(HOME).from);
    }
    this.wake();
  }

  private readonly wake = () => {
    this.still = 0;
    const mayDraw = this.isVisible && this.outside !== null && !this.isClosed;
    if (!mayDraw || this.frame !== 0) return;
    this.lastDrawn = performance.now();
    this.frame = requestAnimationFrame(this.draw);
  };

  private readonly draw = (now: number) => {
    this.frame = 0;
    const passed = Math.max(0, (now - this.lastDrawn) / 1000);
    const seconds = Math.min(LONGEST_FRAME, passed);
    this.lastDrawn = now;
    if (this.opened !== this.target) {
      this.opened = openedAfter(this.opened, this.target, seconds);
      this.showOpening();
      this.sayWhatShows();
    }
    this.effect.move(seconds);
    this.fly(seconds);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.still += seconds;
    const isBusy =
      this.opened !== this.target ||
      this.flight !== null ||
      this.controls.autoRotate ||
      this.still < SETTLES_IN;
    if (this.isVisible && isBusy) {
      this.frame = requestAnimationFrame(this.draw);
    }
  };

  private fly(seconds: number) {
    if (!this.flight) return;
    const { from, at } = this.flight;
    const nearer = this.movesByItself ? 1 - 0.02 ** seconds : 1;
    this.camera.position.lerp(from, nearer);
    this.controls.target.lerp(at, nearer);
    if (this.camera.position.distanceTo(from) < 0.02) this.flight = null;
  }
}
