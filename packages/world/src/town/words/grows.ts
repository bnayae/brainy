import * as T from "three";
import { Many } from "./goods";
import { Happens, lerp, type Stand, soft, springs } from "./happens";
import type { Shelf } from "./models";

/** Two who stand behind it, or one. */
const behind =
  (one: number, two: number, z: number) =>
  (many: number): readonly Stand[] =>
    many > 1
      ? [
          [-two, z],
          [two, z],
        ]
      : [[one, z]];

const SOIL = 0.5;
/** A little flower is put into the soil. When the time runs on it grows, and a butterfly finds it. */
export class Plant extends Happens {
  readonly runs = 0.42;
  override readonly lasts = 3;
  readonly #box = this.thing("planter", 0.96, "x");
  readonly #flower = this.thing("flower", 1);
  readonly #butterfly = this.thing("butterfly", 1, "x");
  readonly stands = behind(0.42, 0.46, -0.6);

  override clock(back: boolean) {
    return back ? ([-0.5, 2.1] as const) : ([0, 1.9] as const);
  }
  hand(which: number, to: T.Vector3) {
    if (this.much > 0.55) return null;
    const { x, y } = this.#flower.mesh.position;
    if (which) return this.world([0.2, SOIL + 0.09 + 0.05 * Math.sin(this.t * 6), -0.06], to);
    return this.world([x - 0.05, y + 0.15, -0.04], to);
  }
  protected moves() {
    const k = this.much;
    this.#box.mesh.position.y = 0;
    const goes = soft(k, 0.06, 0.34);
    const bobs = this.goes ? 0.12 * Math.max(0, Math.sin(this.t * 3.6)) : 0;
    const grows = springs(k, 0.5, 0.86);
    const shakes = this.edge ? 0.08 * Math.sin(this.t * 7) * (0.5 + 0.5 * Math.sin(this.t * 1.6)) : 0;
    const { mesh } = this.#flower;
    mesh.position.set(
      lerp(0.3, 0, goes),
      lerp(SOIL + 0.1, SOIL - 0.02, goes) + 0.34 * Math.sin(goes * Math.PI) + bobs,
      lerp(0.08, 0, goes),
    );
    mesh.rotation.z = lerp(-1.25, 0, goes) + shakes + grows * 0.05 * Math.sin(this.t * 1.7);
    mesh.scale.setScalar(0.44 + 0.62 * grows);
    const comes = soft(k, 0.8, 1);
    const { mesh: wings } = this.#butterfly;
    wings.visible = comes > 0.01;
    const a = this.t * 1.25;
    wings.position.set(
      0.38 * Math.cos(a) + (1 - comes) * 0.7,
      SOIL + 1.02 + 0.1 * Math.sin(this.t * 2.9) + (1 - comes) * 0.6,
      0.3 * Math.sin(a) + 0.16,
    );
    wings.scale.set(0.3 * (0.35 + 0.65 * Math.abs(Math.sin(this.t * 8))), 0.3, 0.3).multiplyScalar(comes);
    wings.rotation.y = 0.5 * Math.sin(a);
  }
}

const TABLE = 0.74;
const PLATE = TABLE * 0.985;
/** How much bigger than in its model the cake is. */
const CAKE = 0.76;
/** Which piece goes first: the ones in front, so that one sees what is missing. */
const ORDER = [-60, -120, 0, 180, 60, 120].map((a) => (a * Math.PI) / 180);
const PIECES = ORDER.length;
/** How much of it all one piece takes. */
const EACH = 0.125;
/** A cake is eaten, piece by piece. Then a bird comes for the crumbs. */
export class Cake extends Happens {
  readonly runs = 0.45;
  override readonly lasts = 3.2;
  readonly #table = this.thing("cafe", TABLE);
  readonly #bird = this.thing("bird", 0.34);
  readonly #pieces = new Many(PIECES);
  readonly #crumbs = new Many(12);
  /** Where the piece of each of them is. */
  readonly #held = [new T.Vector3(), new T.Vector3()] as const;
  readonly #holds = [false, false];
  readonly stands = behind(-0.16, 0.42, -0.74);

  constructor() {
    super();
    this.group.add(this.#pieces.mesh, this.#crumbs.mesh);
  }
  override lay(shelf: Shelf) {
    super.lay(shelf);
    const shape = shelf.shapes.get("slice");
    if (shape) for (const m of [this.#pieces, this.#crumbs]) m.lay(shape, shelf.painting);
  }
  hand(which: number, to: T.Vector3) {
    const at = this.#held[which ? 1 : 0];
    return this.#holds[which] ? this.world([at.x - 0.03, at.y - 0.02, at.z], to) : null;
  }
  protected moves() {
    const k = this.much;
    this.#table.mesh.position.y = 0;
    this.#holds.fill(false);
    let eaten = 0;
    ORDER.forEach((a, i) => {
      const by = this.many > 1 ? i % 2 : 0;
      let p = T.MathUtils.clamp((k - i * EACH) / (EACH * this.many), 0, 1);
      const held = p > 0.02 && p < 0.98;
      // While it goes on and on one bites, and bites again.
      if (held && this.goes) p = 0.52 + 0.2 * Math.sin(this.t * 2.6 + by * 2);
      const goes = soft(p, 0.05, 0.62);
      const size = 0.517 * CAKE * (1 - 0.35 * goes) * (1 - soft(p, 0.72, 0.95));
      const out = 0.24 * CAKE;
      const at = this.#held[by ? 1 : 0];
      const mouth = this.group.worldToLocal(mid.copy(this.mouths[by ? 1 : 0]));
      const place = [
        lerp(Math.cos(a) * out, mouth.x, goes),
        lerp(PLATE + 0.258 * CAKE, mouth.y - 0.03, goes) + 0.1 * Math.sin(goes * Math.PI),
        lerp(-Math.sin(a) * out, mouth.z + 0.1, goes),
      ] as const;
      if (held) {
        at.set(...place);
        this.#holds[by] = p < 0.9;
      }
      if (p > 0.7) eaten++;
      this.#pieces.put(i, place, lerp(a, Math.PI / 2, goes), size);
    });
    this.#pieces.done(this.gone.value);
    for (let i = 0; i < 12; i++) {
      const [a, r] = [i * 2.4, 0.06 + 0.2 * ((i * 0.37) % 1)];
      const size = i < eaten * 2 ? 0.05 + 0.03 * ((i * 0.61) % 1) : 0;
      this.#crumbs.put(i, [Math.cos(a) * r, PLATE + 0.02, Math.sin(a) * r], i, size);
    }
    this.#crumbs.done(this.gone.value);
    // It is shy, and comes only when nobody eats any more.
    const comes = soft(k, 0.88, 1);
    const { mesh } = this.#bird;
    mesh.visible = comes > 0.01;
    const pecks =
      comes > 0.98 ? Math.max(0, Math.sin(this.t * 7)) * (Math.sin(this.t * 1.3) > -0.2 ? 1 : 0) : 0;
    mesh.position.set(
      lerp(1.2, 0.16, comes),
      lerp(1.9, PLATE, comes) + 0.25 * Math.sin(comes * Math.PI),
      0.14,
    );
    mesh.rotation.set(0.55 * pecks, -0.7, 0.16 * Math.sin(comes * 40) * (1 - comes));
  }
  override dispose() {
    super.dispose();
    for (const m of [this.#pieces, this.#crumbs]) m.dispose();
  }
}
const mid = new T.Vector3();
