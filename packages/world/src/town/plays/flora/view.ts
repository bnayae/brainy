import * as T from "three";
import type { Shot, Stage } from "../../live";
import type { Craft } from "../craft";
import { sheet } from "./brush";
import type { PlantsPicture } from "./look";
import { type Flow, type Painted, paint, type Room } from "./scenes";

/** How high the picture is in its own units, upright and sideways, and how many pixels each of them has. */
const HIGH = { up: 780, wide: 390 } as const;
const FINE = { up: 2, wide: 2.8 } as const;
/** Over everything that stands in the street. */
const OVER = 30;
/** Seconds until one picture took the place of another, and how long something small is on its way. */
const COMES = 0.34;
const GOES = 2.4;
const EACH = 3;
const M = new T.Matrix4();
const C = new T.Color();

interface Layer {
  mesh: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  map: T.CanvasTexture;
  canvas: HTMLCanvasElement;
  flows: Flow[];
}
/** Where one learns of the plants: a painted picture that stands before the eye, and the garden is dark behind it. */
export class PlantsView {
  readonly #calm: boolean;
  readonly #craft: Craft;
  readonly #shot: (upright: boolean) => Shot;
  /** The circles on the floor, in the place of the pots. */
  readonly #pads: readonly (readonly [x: number, z: number])[];
  readonly #group = new T.Group();
  readonly #plane = new T.PlaneGeometry(1, 1);
  readonly #dots: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  readonly #parent: T.Object3D;
  #room: Room | null = null;
  #look: PlantsPicture | null = null;
  #named = "";
  /** What lies there, the newest last. */
  #layers: Layer[] = [];
  #sheets = new Map<string, HTMLCanvasElement>();
  #wants: (() => void)[] = [];
  /** It has to be painted, once all that is in it is there. */
  #asks = false;
  #much = 0;
  #time = 0;

  constructor(
    stage: Stage,
    craft: Craft,
    pads: readonly (readonly [x: number, z: number])[],
    shot: (upright: boolean) => Shot,
  ) {
    this.#calm = stage.calm;
    this.#craft = craft;
    this.#pads = pads;
    this.#shot = shot;
    this.#parent = stage.scene.scene;
    const [dot, c] = sheet(64, 64);
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.45, "#ffffff");
    g.addColorStop(0.55, "rgb(255 255 255 / 0.45)");
    g.addColorStop(1, "rgb(255 255 255 / 0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    this.#dots = new T.InstancedMesh(this.#plane, this.#paper(new T.CanvasTexture(dot)), 24);
    this.#dots.frustumCulled = false;
    this.#dots.renderOrder = OVER + 2;
    this.#dots.count = 0;
    this.#group.add(this.#dots);
    this.#group.visible = false;
    this.#parent.add(this.#group);
    stage.scene.glows.push(this.#group);
  }
  #paper(map: T.Texture) {
    map.colorSpace = T.SRGBColorSpace;
    return new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
  }
  /** The picture covers what stands behind it. */
  get covers() {
    return this.#much > 0.5;
  }
  /** The next one is being painted. */
  get busy() {
    return this.#asks;
  }
  show(look: PlantsPicture | null) {
    const name = JSON.stringify(look);
    if (name === this.#named) return;
    this.#named = name;
    this.#look = look;
    this.#asks = !!look;
    this.#wants = [];
  }
  /** Where the circles are seen once the camera stands still. */
  #rooms(aspect: number): Room {
    const upright = aspect < 1;
    const h = HIGH[upright ? "up" : "wide"];
    const w = h * aspect;
    const { from, to, fov } = this.#shot(upright);
    const eye = new T.PerspectiveCamera(fov, aspect);
    eye.position.set(...from);
    eye.lookAt(...to);
    eye.updateMatrixWorld(true);
    const across = this.#pads.map(([x, z]) => {
      const [a, , b] = this.#craft.out([x, 0, z]);
      return (new T.Vector3(a, 0, b).project(eye).x / 2 + 0.5) * w;
    });
    return {
      w,
      h,
      upright,
      across: across as unknown as Room["across"],
      fine: FINE[upright ? "up" : "wide"],
    };
  }
  /** Gives what was painted before. Otherwise it is painted in one of the next pictures. */
  #sheet =
    (fine: number): Painted =>
    (name, w, h, make) => {
      const [a, b] = [Math.round(w * fine), Math.round(h * fine)];
      const key = `${name} ${a} ${b}`;
      const old = this.#sheets.get(key);
      if (old) return old;
      this.#wants.push(() => void this.#sheets.set(key, make(a, b)));
      return null;
    };
  #work(look: PlantsPicture, room: Room) {
    const next = this.#wants.shift();
    if (next) return next();
    const get = this.#sheet(room.fine);
    const [, dry] = sheet(1, 1);
    paint(dry, get, look, room);
    if (this.#wants.length) return;
    this.#asks = false;
    const [canvas, c] = sheet(room.w * room.fine, room.h * room.fine);
    c.scale(room.fine, room.fine);
    const flows = paint(c, get, look, room);
    const map = new T.CanvasTexture(canvas);
    map.generateMipmaps = false;
    map.minFilter = T.LinearFilter;
    const mesh = new T.Mesh(this.#plane, this.#paper(map));
    mesh.scale.set(room.w, room.h, 1);
    mesh.material.opacity = this.#calm ? 1 : 0;
    mesh.frustumCulled = false;
    this.#group.add(mesh);
    this.#layers.push({ mesh, map, canvas, flows });
  }
  #drop(layer: Layer | undefined) {
    if (!layer) return;
    this.#group.remove(layer.mesh);
    layer.mesh.material.dispose();
    layer.map.dispose();
  }
  step(dt: number, cam: T.PerspectiveCamera) {
    const look = this.#look;
    const room = this.#room;
    if (look && (!room || Math.abs(room.w / room.h - cam.aspect) > 0.004)) {
      this.#room = this.#rooms(cam.aspect);
      this.#asks = true;
      this.#wants = [];
    }
    if (look && this.#asks && this.#room) this.#work(look, this.#room);
    const fast = this.#calm ? 1 : dt / COMES;
    this.#much = Math.min(1, Math.max(0, this.#much + (look && this.#layers.length ? fast : -fast)));
    this.#group.visible = this.#much > 0;
    if (!this.#group.visible) {
      if (!look && this.#layers.length) this.#clear();
      return;
    }
    this.#time += dt;
    this.#layers.forEach((l, i) => {
      const { material } = l.mesh;
      l.mesh.renderOrder = OVER + Math.min(1, i);
      const to = look ? 1 : this.#much;
      material.opacity = look ? Math.min(to, material.opacity + fast) : Math.min(material.opacity, to);
    });
    // Once the newest covers the others, they go.
    const last = this.#layers.at(-1);
    if (last && last.mesh.material.opacity >= 1 && this.#layers.length > 1) {
      for (const l of this.#layers.slice(0, -1)) this.#drop(l);
      this.#layers = [last];
    }
    this.#move(last);
    const r = this.#room;
    if (!r) return;
    this.#group.quaternion.copy(cam.quaternion);
    this.#group.position.set(0, 0, -1).applyQuaternion(cam.quaternion).add(cam.position);
    this.#group.scale.setScalar((2 * Math.tan((cam.fov * Math.PI) / 360)) / r.h);
  }
  #move(layer: Layer | undefined) {
    const r = this.#room;
    let n = 0;
    if (layer && r && !this.#calm)
      layer.flows.forEach(({ way: [a, b, c], color, size }, f) => {
        for (let i = 0; i < EACH; i++) {
          const t = (this.#time / GOES + i / EACH + f * 0.13) % 1;
          const u = 1 - t;
          const at = (k: 0 | 1) => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k];
          const k = size * 2 * Math.min(1, Math.sin(Math.PI * t) * 2.2) * layer.mesh.material.opacity;
          this.#dots.setMatrixAt(n, M.makeScale(k, k, 1).setPosition(at(0) - r.w / 2, r.h / 2 - at(1), 0));
          this.#dots.setColorAt(n++, C.set(color));
        }
      });
    this.#dots.count = n;
    this.#dots.visible = n > 0;
    this.#dots.instanceMatrix.needsUpdate = true;
    if (this.#dots.instanceColor) this.#dots.instanceColor.needsUpdate = true;
  }
  /** Nobody looks any more, so nothing of it stays in memory. */
  #clear() {
    for (const l of this.#layers) this.#drop(l);
    this.#layers = [];
    this.#sheets.clear();
    this.#wants = [];
    this.#room = null;
  }
  dispose() {
    this.#clear();
    this.#parent.remove(this.#group);
    this.#plane.dispose();
    this.#dots.material.map?.dispose();
    this.#dots.material.dispose();
    this.#dots.dispose();
  }
}
