import * as T from "three";
import { Far } from "./far";
import { at, chance, colour, contact, type Kit, type Look, type Solid, soft, turned } from "./kit";
import type { Show, Way, WayKind } from "./way";

/**
 * To the living garden: two planters. What grows in them winds up, meets over one's head and makes the way in. Every stem
 * and every leaf knows when its turn is, and all of them follow one number.
 */
const TURN = Math.PI * 2;
/** Half as wide as the way is, how high its sides are, and how high the arch over them is. */
const [WIDE, SIDE, OVER] = [1.26, 1.67, 1.12];
const STEMS = [
  { thick: 0.062, hue: "#8a6f52" },
  { thick: 0.045, hue: "#5f8a44" },
  { thick: 0.034, hue: "#77a352" },
] as const;
const [LEAVES, FLOWERS] = [300, 14];

/** Where stem `j` of one side is at `k`, from the planter to the top of the arch. */
function along(k: number, side: number, j: number): T.Vector3 {
  const p = new T.Vector3();
  if (k < 0.42) {
    const q = k / 0.42;
    p.set(WIDE + 0.02 - 0.06 * Math.sin(q * 3), 0.42 + q * 1.25, 0);
  } else {
    const a = ((k - 0.42) / 0.58) * Math.PI * 0.5;
    p.set(WIDE * Math.cos(a), SIDE + OVER * Math.sin(a), 0);
  }
  const lean = k * Math.PI * 0.5;
  const winds = k * 11 + (j * TURN) / 3;
  const r = 0.1 * (1 - 0.35 * k) + 0.02 * j;
  p.x += Math.cos(winds) * r * (0.6 + 0.4 * Math.cos(lean));
  p.y += Math.cos(winds) * r * Math.sin(lean) * 0.6;
  p.z += Math.sin(winds) * r;
  p.x *= side;
  return p;
}
const rgb = (c: string) => colour(c).toArray() as number[];

class Arch implements Way {
  readonly group = new T.Group();
  readonly #near = { value: 0 };
  /** How much of it has grown, from 0 to 1. */
  readonly #grown = { value: 0 };
  readonly #spill;
  readonly #flies;

  constructor(kit: Kit, far: Far) {
    const stone: Look = { map: kit.picture("slab"), size: [1.6, 0.27], tint: "#cfc9d6" };
    const soil: Look = { tint: "#33241f" };
    // Everything grows out of a point of its own at a time of its own. The pots have always been there.
    const all = kit.solid({
      head: "attribute vec4 axis;attribute vec3 hue;attribute float when;",
      tells: "varying vec3 vHue;varying float vWhen;",
      code: `vHue=hue;vWhen=when;float k=clamp((grown-when)/mix(.06,.07,axis.w),0.,1.);k=mix(k,k*k*(3.-2.*k)*(1.+.25*sin(k*3.1416)),axis.w);
 p=axis.xyz+(p-axis.xyz)*k;n*=min(1.,k);p.z+=axis.w*.02*sin(time*1.6+when*40.)*length(p-axis.xyz)*4.;`,
      uniforms: { grown: this.#grown, time: kit.time },
    });
    const always = { axis: [0, 0, 0, 0], hue: [1, 1, 1], when: [-1] };
    for (const x of [-1, 1]) {
      const pot = turned(
        [
          [0, 0],
          [0.34, 0],
          [0.38, 0.05],
          [0.42, 0.34],
          [0.5, 0.4],
          [0.5, 0.5],
          [0.43, 0.5],
          [0.41, 0.44],
          [0, 0.44],
        ],
        28,
      );
      all
        .add(pot, stone, [x * 1.28, 0, 0], 0.012, always)
        .add(new T.CylinderGeometry(0.41, 0.41, 0.02, 24), soil, [x * 1.28, 0.45, 0], 0, always);
      this.group.add(at(contact(1.5, 1.5), x * 1.28, 0.012, 0));
    }
    this.#stems(kit, all);
    this.#blooms(kit, all);
    this.group.add(all.build(), this.#way(kit, far));
    this.#spill = kit.spill(1, 4, "#8dffc4");
    this.#spill.mesh.position.z = 0.1;
    this.#flies = kit.sparks(
      90,
      (i, t) => {
        const a = t * (0.2 + 0.25 * chance(i, 2)) + chance(i) * 9;
        const blinks = 0.35 + 0.65 * Math.sin(t * 3 * chance(i, 4) + i);
        return [
          Math.sin(a * 1.7 + i) * 1.6,
          0.5 + chance(i, 3) * 2.4 + 0.25 * Math.sin(a * 2.3),
          0.35 + Math.cos(a + i) * 0.7,
          this.#near.value * blinks * (0.25 + 0.75 * this.#grown.value),
        ];
      },
      "#c8ffb0",
      0.05,
    );
    this.group.add(this.#spill.mesh, this.#flies.mesh);
  }
  /** The stems: where the growing hasn't come to yet, one is as thin as nothing. */
  #stems(kit: Kit, all: Solid) {
    const paint: Look = {
      map: kit.picture("plank"),
      size: [0.5, 0.5],
      tint: "#c8c2b8",
      shine: 0.12,
      more: "c*=vHue*1.6;",
    };
    const [along_, round] = [64, 6];
    for (const side of [-1, 1])
      STEMS.forEach(({ thick, hue }, j) => {
        const curve = new T.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => along(i / 23, side, j)));
        const g = new T.TubeGeometry(curve, along_, 1, round);
        const [p, n] = [g.getAttribute("position"), g.getAttribute("normal")];
        const [axis, when] = [new Float32Array(p.count * 4), new Float32Array(p.count)];
        for (let i = 0; i < p.count; i++) {
          const k = Math.floor(i / (round + 1)) / along_;
          const r = thick * (1.15 - 0.72 * k);
          const mid = [p.getX(i) - n.getX(i), p.getY(i) - n.getY(i), p.getZ(i) - n.getZ(i)] as const;
          axis.set(mid, i * 4);
          p.setXYZ(i, mid[0] + n.getX(i) * r, mid[1] + n.getY(i) * r, mid[2] + n.getZ(i) * r);
          when[i] = k * 0.92;
        }
        g.setAttribute("axis", new T.BufferAttribute(axis, 4));
        g.setAttribute("when", new T.BufferAttribute(when, 1));
        all.add(g, paint, [], 0.011, { hue: rgb(hue) });
      });
  }
  /** The leaves, which open once the stem has passed them, and the flowers. */
  #blooms(kit: Kit, all: Solid) {
    const green: Look = {
      map: kit.picture("leaf"),
      cut: true,
      uniforms: { grown: this.#grown, near: this.#near },
      more: "c*=vHue*1.5;own+=vec3(.30,.85,.48)*smoothstep(.14,.0,grown-vWhen)*step(vWhen,grown)*near*.8;",
    };
    const leaf = new T.PlaneGeometry(0.13, 0.26, 2, 2).translate(0, 0.13, 0);
    const p = leaf.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setZ(i, -Math.abs(p.getX(i)) * 0.35 - p.getY(i) * p.getY(i) * 1.1);
    leaf.computeVertexNormals();
    const up = new T.Vector3(0, 1, 0);
    const flowers: { at: T.Vector3; when: number }[] = [];
    for (let i = 0; i < LEAVES; i++) {
      const k = chance(i, 7) ** 0.75;
      const [side, j] = [i % 2 ? 1 : -1, i % 3];
      const b = chance(i, 3) * TURN;
      const out = new T.Vector3(Math.cos(b), Math.sin(b) * 0.9 + 0.15, Math.sin(b * 1.7) * 0.9 + 0.35);
      out.normalize();
      const root = along(k, side, j).lerp(along(k, side, 0).lerp(along(k, side, 1), 0.5), 0.3);
      const turn = new T.Quaternion()
        .setFromUnitVectors(up, out)
        .multiply(new T.Quaternion().setFromAxisAngle(up, chance(i, 5) * TURN));
      const big = 0.8 + chance(i, 6) * 0.95;
      const g = leaf.clone().applyMatrix4(new T.Matrix4().compose(root, turn, new T.Vector3(big, big, big)));
      if (i % Math.floor(LEAVES / FLOWERS) === 3)
        flowers.push({
          at: along(k, side, j)
            .addScaledVector(out, 0.13)
            .add(new T.Vector3(0, 0, 0.16)),
          when: k * 0.92 + 0.03,
        });
      const tone = chance(i, 8);
      all.add(g, green, [], 0, {
        axis: [...root.toArray(), 1],
        hue: [0.62 + 0.56 * tone, 0.82 + 0.3 * tone, 0.72],
        when: [k * 0.92 + 0.01],
      });
    }
    const petal = new T.ShapeGeometry(
      new T.Shape(
        Array.from({ length: 40 }, (_, i) => {
          const a = (i / 40) * TURN;
          const r = 0.09 * (0.62 + 0.38 * Math.abs(Math.cos(a * 2.5)));
          return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r);
        }),
      ),
    );
    const flower: Look = {
      uniforms: { near: this.#near },
      more: "c*=vHue;own+=vHue*(.12+.30*near);",
    };
    flowers.forEach(({ at: { x, y, z }, when }, i) => {
      const lean = [(chance(i) - 0.5) * 0.8, (chance(i, 2) - 0.5) * 0.8, chance(i, 3) * 6];
      const own = { axis: [x, y, z, 1], when: [when] };
      all
        .add(petal.clone(), flower, [x, y, z, ...lean], 0.007, {
          ...own,
          hue: rgb(i % 3 ? "#f7c9ec" : "#fff0b8"),
        })
        .add(new T.SphereGeometry(0.02, 8, 6), flower, [x, y, z + 0.012], 0.004, {
          ...own,
          hue: rgb("#ffd86a"),
        });
    });
  }
  /** The way itself: at first only air with small lights in it, then the garden by night. */
  #way(kit: Kit, far: Far) {
    const [w, top] = [WIDE - 0.06, OVER - 0.06];
    const s = new T.Shape().moveTo(-w, 0).lineTo(w, 0).lineTo(w, SIDE);
    s.absellipse(0, SIDE, w, top, 0, Math.PI, false, 0).lineTo(-w, 0);
    const way = kit.pane(
      new T.ShapeGeometry(s, 32),
      `${Far.glsl}void main(){vec2 u=vO.xy;float y=u.y>${SIDE}?length((u-vec2(0.,${SIDE}))/vec2(${w.toFixed(2)},${top.toFixed(2)})):abs(u.x)/${w.toFixed(2)},f=fbm(u*2.2+vec2(time*.12,-time*.2)),k=clamp((grown-.74)/.26,0.,1.),show=smoothstep(1.25-k*1.45,1.5-k*1.45,1.-y+.55*(f-.5)+.05)*step(.001,k);
 vec3 c=mix(see(vec2(0.)),glow*.85,(1.-smoothstep(0.,.5,show))*.75);gl_FragColor=vec4(c+glow*smoothstep(.8,1.,y)*.18,show*(1.-smoothstep(.965,1.,y)));}`,
      { ...far.uniforms, grown: this.#grown, glow: { value: colour("#86f5b8") } },
      { transparent: true, depthWrite: false },
    );
    way.renderOrder = 3;
    way.position.z = -0.05;
    return way;
  }
  step({ t, near, load, calm, pixels }: Show) {
    this.#near.value = near;
    this.#grown.value = 0.16 + 0.05 * near + 0.85 * load;
    this.#spill.power = 0.05 * near + 0.55 * soft(0.5, 1, load);
    this.#flies.step(t, pixels, !calm && near > 0.02);
  }
}

export const kind: WayKind = {
  pictures: ["slab", "plank", "leaf"],
  light: "#8dffc0",
  hole: [1.4, 1],
  stand: [-0.78, 2.2],
  tall: { from: [-0.1, 2.05, 6.9], to: [0, 1.55, 0], fov: 60 },
  wide: { from: [-0.4, 1.9, 5.8], to: [0, 1.55, -0.5], fov: 46 },
  beyond: 3.4,
  least: 4.2,
  stops: [
    [-1.28, 0, 0.5, 0.5, 1.2],
    [1.28, 0, 0.5, 0.5, 1.2],
  ],
  sign: [0, 0, -0.3],
  build: (kit, far) => new Arch(kit, far),
};
