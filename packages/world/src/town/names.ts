import { Group, type PerspectiveCamera } from "three";
import { RADIUS } from "../street/circles";
import { city } from "../street/looks/city";
import { Sign } from "../street/marks";
import { Board } from "../yard/signs";
import type { Spot } from "./live";

/** From how near the name of a circle is read, and of the one that the place leads to, in metres. */
const NEAR = 5;
const FAR = 24;
/** How much bigger the words of that one are, and how much smaller the circle of the others is. */
const BIG = 1.45;
export const QUIET = 0.72;
/** The drawing in a circle, in metres, and how much longer it is than wide, because one sees it from the side. */
const DRAWING = 1.15;
const LONG = 1.5;

/** What each circle is for: a drawing in it, and its name on the ground before it, for whoever comes near. */
export class Names {
  readonly group = new Group();
  #all: { spot: Spot; sign: Sign; drawing: Board | null; seen: number }[];

  constructor(spots: readonly Spot[]) {
    this.#all = spots.flatMap((spot) => {
      if (!spot.name) return [];
      const sign = new Sign(spot.name, city.marks);
      sign.mesh.material.opacity = 0;
      // It stands on the ground, and nothing that lies there cuts it.
      sign.mesh.material.depthTest = false;
      const drawing = spot.drawing ? draw(spot.drawing) : null;
      this.group.add(sign.mesh);
      if (drawing) {
        drawing.mesh.position.set(spot.x, 0.024, spot.z);
        this.group.add(drawing.mesh);
      }
      return [{ spot, sign, drawing, seen: 0 }];
    });
  }
  /**
   * `high` is how many pixels of the page the picture is high, and `leads` whether the one that the place leads to calls
   * now. `off`: the camera looks at something else. `aside`: that one isn't seen now, and a signpost shows the way to it.
   */
  step(
    dt: number,
    eye: PerspectiveCamera,
    high: number,
    who: { x: number; z: number },
    { leads, off, aside, calm }: { leads: boolean; off: boolean; aside: boolean; calm: boolean },
  ) {
    this.group.visible = !off;
    if (off) return;
    const tan = Math.tan((eye.fov * Math.PI) / 360) * 2;
    for (const one of this.#all) {
      const { spot, sign, drawing } = one;
      const calls = !!spot.leads && leads;
      // Whoever stands in it has found it: then the words make room for what is pressed.
      const near = Math.hypot(spot.x - who.x, spot.z - who.z);
      const lost = !!spot.leads && aside;
      const to = near < (calls ? FAR : NEAR) && near > RADIUS + 0.3 && !lost ? 1 : 0;
      one.seen += (to - one.seen) * (calm ? 1 : 1 - Math.exp(-dt * 6));
      sign.mesh.visible = one.seen > 0.02;
      sign.mesh.material.opacity = one.seen;
      const [dx, dz] = [eye.position.x - spot.x, eye.position.z - spot.z];
      const far = Math.hypot(dx, dz) || 1;
      if (drawing) {
        drawing.mesh.material.opacity = calls ? 1 : 0.35 + 0.55 * one.seen;
        drawing.mesh.visible = calls || far < 14;
        drawing.mesh.rotation.set(-Math.PI / 2, 0, Math.atan2(dx, dz));
        const k = DRAWING * (spot.leads ? 1 : QUIET);
        drawing.mesh.scale.set(k, k * LONG, 1);
      }
      if (!sign.mesh.visible) continue;
      const before = spot.leads ? 1.35 : 1.05;
      const [x, z] = [spot.x + (dx / far) * before, spot.z + (dz / far) * before];
      const long = Math.hypot(eye.position.x - x, eye.position.y - 0.2, eye.position.z - z);
      sign.hang(x, 0.3, z, high / (tan * long) / (spot.leads ? BIG : 1.1));
      sign.mesh.quaternion.copy(eye.quaternion);
    }
  }
  dispose() {
    for (const { sign, drawing } of this.#all) {
      sign.dispose();
      drawing?.dispose();
    }
  }
}
/** White lines, as on the buttons, with a soft edge. */
function draw(path: string): Board {
  const board = new Board(192, 192, 1.6);
  board.draw((c, w) => {
    const { back, text } = city.marks.sign;
    c.scale(w / 48, w / 48);
    c.lineJoin = "round";
    c.lineCap = "round";
    const line = new Path2D(path);
    for (const [style, wide] of [
      [`${back}90`, 6.5],
      [text, 3.2],
    ] as const) {
      c.strokeStyle = style;
      c.lineWidth = wide;
      c.stroke(line);
    }
  });
  board.mesh.renderOrder = 2;
  return board;
}
