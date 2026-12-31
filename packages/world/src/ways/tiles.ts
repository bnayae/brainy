import * as T from "three";
import { Far } from "./far";
import { at, block, chance, colour, contact, framed, type Kit, type Look, type Moves, soft } from "./kit";
import type { Show, Way, WayKind } from "./way";

/**
 * To the street of the multiplication table: a shutter of tiles in a shop front, six rows of four. One whole row turns at
 * a time, so the way is open after six times four.
 */
const [WIDE, HIGH, ROWS, COLS] = [2, 2.4, 6, 4];
const [W, H] = [WIDE / COLS, HIGH / ROWS];
const LOW = 0.17;
const MIDDLE = LOW + HIGH / 2;
/** Each row has a colour of its own, as the evening sky has. */
const HUES = ["#2b6f86", "#3a93a0", "#79b8ae", "#ead9b0", "#eda25f", "#d9694f"];
/** How much of the wait one row is, and how much later each tile in it turns than the one beside it. */
const [ROW, LATER] = [1 / ROWS, 0.012];

class Tiles implements Way {
  readonly group = new T.Group();
  readonly #turns: T.IUniform<number[]> = { value: Array(ROWS * COLS).fill(0) };
  readonly #lit: T.IUniform<number[]> = { value: Array(ROWS * COLS).fill(0) };
  readonly #spill;
  readonly #dust;
  /** When each row turned. */
  readonly #when: number[] = Array(ROWS).fill(99);

  constructor(kit: Kit, far: Far) {
    const stone: Look = { map: kit.picture("cream"), size: [2.9, 0.235], tint: "#c2b4a8" };
    const wood: Look = { map: kit.picture("plank"), size: [2, 2], tint: "#7e4438" };
    const side = WIDE / 2;
    const it = kit
      .solid()
      .add(
        framed(
          [
            [-1.58, 0],
            [1.58, 0],
            [1.58, 2.74],
            [-1.58, 2.74],
          ],
          [
            [-side - 0.03, 0.14],
            [side + 0.03, 0.14],
            [side + 0.03, 0.2 + HIGH],
            [-side - 0.03, 0.2 + HIGH],
          ],
          0.18,
        ),
        stone,
        [0, 0, -0.12],
        0.008,
      )
      .add(block(3.3, 0.14, 0.4), stone, [0, 0.07, 0.08])
      .add(block(WIDE + 0.44, 0.14, 0.18, 0.02), wood, [0, 0.27 + HIGH, 0.09]);
    for (const x of [-1, 1])
      it.add(block(0.13, HIGH + 0.2, 0.14, 0.02), wood, [x * (side + 0.085), 0.17 + HIGH / 2, 0.09]);

    const moves: Moves = {
      head: "attribute vec4 mid;attribute vec3 hue;",
      tells: "varying vec3 vHue;varying float vLit;",
      code: `int i=int(mid.w+.5);float k=turns[i],a=k*1.5708,c=cos(a),s=sin(a);vHue=hue;vLit=lit[i];vec3 q=p-mid.xyz;
 p=k>.995?vec3(0.,-9.,0.):mid.xyz+vec3(q.x,q.y*c+q.z*s,q.z*c-q.y*s+.16*sin(k*3.1416));n=vec3(n.x,n.y*c+n.z*s,n.z*c-n.y*s);`,
      uniforms: { turns: this.#turns, lit: this.#lit },
    };
    const tile: Look = {
      map: kit.picture("tess"),
      size: [W, W],
      shine: 0.35,
      more: "c*=vHue;own+=vec3(.35,.79,.89)*vLit;",
    };
    const all = kit.solid(moves);
    for (let i = 0; i < ROWS * COLS; i++) {
      const [row, col] = [Math.floor(i / COLS), i % COLS];
      const place = [-side + W * (col + 0.5), LOW + H * (row + 0.5), 0.05];
      const { r, g, b } = colour(HUES[row] ?? "#fff");
      all.add(block(W - 0.022, H - 0.022, 0.05, 0.012), tile, place, 0.006, {
        mid: [...place, i],
        hue: [r, g, b],
      });
    }
    const shutter = all.build();
    // Its parts are elsewhere than their points say.

    const way = kit.pane(
      new T.PlaneGeometry(WIDE + 0.06, HIGH + 0.06),
      `${Far.glsl}void main(){vec2 q=abs(vU*2.-1.);gl_FragColor=vec4(see(vec2(0.))+glow*smoothstep(.75,1.,max(q.x,q.y))*.22,1.);}`,
      { ...far.uniforms, glow: { value: colour("#a8e6f0") } },
    );
    this.#spill = kit.spill(1.05, 4.2, "#a9e2ee");
    this.#spill.mesh.position.z = 0.3;
    this.#dust = kit.sparks(
      96,
      (i, t) => {
        const row = i % ROWS;
        const q = t - (this.#when[row] ?? 99) - chance(i, 4) * 0.3;
        if (q < 0 || q > 1.4) return [0, -9, 0, 0];
        return [
          (chance(i, 2) - 0.5) * WIDE,
          LOW + H * (row + chance(i, 3)) - 0.1 * q,
          0.12 + q * 0.5,
          soft(0, 0.1, q) * soft(1.4, 0.4, q),
        ];
      },
      "#bff1ff",
      0.045,
    );
    this.group.add(
      it.build(),
      shutter,
      at(way, 0, MIDDLE, -0.03),
      at(contact(3.5, 0.9), 0, 0.012, 0.35),
      this.#spill.mesh,
      this.#dust.mesh,
    );
  }
  step({ t, near, load, calm, pixels }: Show) {
    for (let i = 0; i < ROWS * COLS; i++) {
      const [row, col] = [Math.floor(i / COLS), i % COLS];
      const from = row * ROW + col * LATER;
      const k = soft(from, from + ROW - COLS * LATER, load);
      const waves = calm ? 0 : Math.max(0, Math.sin(t * 2.4 - row * 0.8 - col * 0.35));
      this.#turns.value[i] = k;
      this.#lit.value[i] = near * (0.1 + 0.1 * waves) * (1 - k) + Math.sin(k * Math.PI) * 0.22;
      if (!col) this.#when[row] = k > 0.02 ? Math.min(this.#when[row] ?? 99, t) : Number.POSITIVE_INFINITY;
    }
    this.#spill.power = 0.06 * near + 0.5 * load;
    this.#dust.step(t, pixels, !calm && near > 0.02);
  }
}

export const kind: WayKind = {
  pictures: ["cream", "plank", "tess"],
  light: "#8fd8e6",
  hole: [1.35, 1.15],
  stand: [-0.8, 1.75],
  tall: { from: [-0.14, 2.05, 6.3], to: [0, 1.35, 0], fov: 60 },
  wide: { from: [-0.35, 1.85, 5], to: [0, 1.35, -0.5], fov: 46 },
  beyond: 3.4,
  least: 4.2,
  stops: [[0, -0.02, 1.62, 0.24, 2.8]],
  sign: [0, 0, 0.55],
  step: (k, [x, z]) => {
    const far = z + (-3.4 - z) * k;
    return {
      x: x * (1 - soft(0, 0.45, k)),
      // Over the stone at its foot.
      y: 0.15 * soft(0.5, 0.3, far) * soft(-0.8, -0.3, far),
      z: far,
    };
  },
  build: (kit, far) => new Tiles(kit, far),
};
