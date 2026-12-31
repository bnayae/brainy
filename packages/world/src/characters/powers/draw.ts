import { Vector3 } from "three";
import { ease } from "../motion";
import { Light } from "./light";
import { type Act, Move } from "./move";
import type { Answer, Going, View } from "./power";

/** When each part of an answer ends, in seconds: turning to us, drawing, holding, pushing, flying. */
const SEND = [0.24, 1.0, 1.12, 1.34, 1.84] as const;
/** Which way it faces while it draws: to us, and a little to its right hand. */
const TO_US = -0.5;

/** Draws the very shape of a thing in the air, in light, and pushes it there. From close, the light runs around the thing. */
export class Draw extends Move {
  protected override free = true;
  protected send(a: Act, dt: number, go: Going, view: View): Answer | null {
    const { t } = a;
    const [turned, drawn, held, pushed, there] = SEND;
    const { points, at } = a.target;
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const box = { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    const size = (view.upright ? 1.5 : 1.3) / Math.max(box.w, box.h * 1.1);
    const middle = v1.set(
      (Math.max(...xs) + Math.min(...xs)) / 2,
      (Math.max(...ys) + Math.min(...ys)) / 2,
      0,
    );
    // Beside it, on the side of its right hand and a little nearer to us, so the body doesn't hide it. On a narrow
    // picture there is no room beside it at the edge, so there it is over the head.
    const beside = v2.set(
      go.x - (view.upright ? 0.35 : 0.4 + (box.w * size) / 2) - middle.x * size,
      go.y + (view.upright ? 2.2 + (box.h * size) / 2 : 2.48) - middle.y * size,
      go.z + 0.3,
    );
    const m = this.hands.motion;
    const wide = view.upright ? 0.034 : 0.026;
    m.reach.open = 0;
    m.mood.focus = 0.7 * (1 - ease(held, pushed, t));
    m.mood.lift = this.hands.calm() ? 0 : ease(0.1, 0.5, t) * (1 - ease(pushed, there, t));
    if (t < held) {
      const n = points.length;
      const share = Math.min(n, Math.max(0, (t - turned) / (drawn - turned)) * n);
      Light.head(points, share, v3).multiplyScalar(size).add(beside);
      if (share > 0) {
        this.hear(a, "draw");
        this.light.draw(points, beside, size, wide, share, ease(drawn, held, t) * 0.8);
        this.light.scatter(dt, points, beside, size, share);
      } else this.light.hide();
      m.reach.to.copy(v3);
      this.lamp.copy(v3);
      return { facing: TO_US, reach: ease(0.02, turned, t) };
    }
    const from = beside;
    const facing = Math.atan2(at.x - go.x, at.z - go.z);
    if (t < pushed) {
      this.hear(a, "draw", "throw");
      // A short pull back, and a push with the open hand.
      const k = ease(held, pushed, t);
      const pull = this.hands.calm() ? 0 : 0.16 * Math.sin(k * Math.PI);
      this.light.draw(
        points,
        v3.copy(from).setZ(from.z + pull),
        size,
        wide * (1 + 0.5 * k),
        points.length,
        0.8,
      );
      m.reach.open = k;
      this.lamp.copy(from);
      const f = go.facing;
      m.reach.to.set(
        go.x + 0.6 * Math.sin(f) - 0.2 * Math.cos(f),
        go.y + 1.35 * this.hands.tall,
        go.z + 0.6 * Math.cos(f) + 0.2 * Math.sin(f),
      );
      return { facing, reach: 1 };
    }
    m.reach.open = 1;
    m.reach.to.copy(at).setY(at.y + 1);
    if (t < there) {
      const k = (t - pushed) / (there - pushed);
      const e = k * k * (1.6 - 0.6 * k);
      const place = (x: number, out: Vector3) => {
        out.copy(from).lerp(at, x);
        out.y += this.hands.calm() ? 0 : Math.sin(x * Math.PI) * 0.5;
        return out;
      };
      const s = (x: number) => size + (1 - size) * x;
      this.light.draw(points, place(e, v3), s(e), wide + (0.075 - wide) * e, points.length, 0.8);
      const steps = [e - 0.12, e - 0.26]
        .filter((x) => x > 0)
        .map((x) => ({ at: place(x, new Vector3()), size: s(x), wide: wide + (0.075 - wide) * x }));
      this.light.follow(dt, points, v3, steps);
      this.lamp.copy(v3);
      return { facing, reach: 1 };
    }
    if (this.hear(a, "draw", "throw", "hit")) this.land(a);
    if (t > there + 0.35) return null;
    return { facing, reach: 1 - ease(there, there + 0.3, t) };
  }
}
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
