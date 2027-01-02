import * as T from "three";
import type { Made, Task, Three } from "../data";
import { pieces, points } from "./pair";
import { type Drawn, ease, mix, type Now, type Sounds, type Stage, Stone, V, type View } from "./stage";

/** The middle of it on the ground. One looks at it towards -x. */
const [X, Z, YAW] = [-2.79, -11.8126, 90];
const STANDS = { up: [-0.93, -11.2757], wide: [-1.86, -9.6648] } as const;
const COLOURS: readonly [Three, Three] = [
  [0.6, 0.46, 1],
  [0.16, 0.95, 0.74],
];
/** How thick a chain is where it only passes, where it winds and where it lies flat, in ångström. */
const THICK = [1.15, 2.9, 1.9];
/** Round which point each of them turns, and where it waits, in ångström, with how it is turned there. */
const WAITS = {
  up: [
    { at: [-10, 1], turn: 0.16 },
    { at: [14, 5], turn: -0.32 },
  ],
  wide: [
    { at: [-12, -3], turn: 0.16 },
    { at: [27, 6], turn: -0.32 },
  ],
} as const;
const ROUND = [-10, 20] as const;
/** Seconds: coming together, going apart, and one round of the pale one that shows how. */
const JOINS = 2.6;
const PARTS = 1.8;
const SHOWN = 4.2;

/** All of one chain as one shape: a round tube along its axis, and beads where the chain wasn't seen. */
export function chain(which: 0 | 1, light: boolean): T.BufferGeometry {
  const raw = Uint8Array.from(atob(points), (c) => c.charCodeAt(0));
  const all = new Int16Array(raw.buffer);
  const [STEPS, SIDES] = light ? [3, 7] : [4, 10];
  let from = which ? (pieces[0] ?? []).reduce((a, b) => a + b, 0) : 0;
  const at: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  let end: T.Vector3 | null = null;
  for (const many of pieces[which] ?? []) {
    const own = [...Array(many)].map((_, i) => {
      const k = (from + i) * 4;
      return {
        p: V(all[k] ?? 0, all[k + 1] ?? 0, all[k + 2] ?? 0).divideScalar(50),
        thick: THICK[all[k + 3] ?? 0] ?? 1,
      };
    });
    from += many;
    const curve = new T.CatmullRomCurve3(own.map(({ p }) => p));
    const n = (many - 1) * STEPS;
    const line = [...Array(n + 1)].map((_, i) => curve.getPoint(i / n));
    const start = line[0] ?? V(0, 0, 0);
    if (end) {
      const beads = Math.round(end.distanceTo(start) / 2.4);
      for (let i = 1; i < beads; i++) {
        const bead = new T.IcosahedronGeometry(0.55, 1);
        const c = end.clone().lerp(start, i / beads);
        const p = bead.getAttribute("position");
        for (let j = 0; j < p.count; j++) {
          index.push(at.length / 3);
          at.push(p.getX(j) + c.x, p.getY(j) + c.y, p.getZ(j) + c.z);
          normal.push(p.getX(j) / 0.55, p.getY(j) / 0.55, p.getZ(j) / 0.55);
        }
      }
    }
    end = line[n] ?? start;
    // It gets thicker and thinner softly, and ends round.
    const thick = (i: number) => {
      let [sum, all_] = [0, 0];
      for (let j = -6; j <= 6; j++) {
        const o = own[Math.round(Math.min(n, Math.max(0, i + j)) / STEPS)];
        sum += (o?.thick ?? 1) * (7 - Math.abs(j));
        all_ += 7 - Math.abs(j);
      }
      return (sum / all_) * Math.min(1, Math.sqrt(Math.min(i, n - i) / 5 + 0.02));
    };
    const side = V(0, 1, 0);
    line.forEach((c, i) => {
      const along = (line[Math.min(n, i + 1)] ?? c)
        .clone()
        .sub(line[Math.max(0, i - 1)] ?? c)
        .normalize();
      side.addScaledVector(along, -side.dot(along));
      if (side.length() < 0.05) side.set(1, 0, 0).addScaledVector(along, -along.x);
      side.normalize();
      const other = along.clone().cross(side);
      const first = at.length / 3;
      for (let j = 0; j < SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2;
        const d = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a));
        const r = thick(i);
        at.push(c.x + d.x * r, c.y + d.y * r, c.z + d.z * r);
        normal.push(d.x, d.y, d.z);
        if (i === n) continue;
        const [u, v] = [first + j, first + ((j + 1) % SIDES)];
        index.push(u, v, u + SIDES, v, v + SIDES, u + SIDES);
      }
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

/** Two proteins that fit each other. One sends for them, and sees them come together. */
export class Proteins implements Stage {
  readonly ground = new T.Group();
  readonly over = new T.Group();
  readonly quiet = "street";
  readonly aside = true;
  readonly #sound: (name: Sounds) => void;
  readonly #stone = new Stone([0.5, 0.9, 0.95], ...STANDS.up);
  readonly #two: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[];
  /** A pale one of the second, that shows where it goes. */
  readonly #pale: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  #is = 0;
  #want = 0;
  #ready = false;
  #time = 0;
  readonly goal = {
    id: "proteins",
    name: "לחבר שני חלבונים",
    drawing: "M3 6h7.500v3.200a2.800 2.800 0 0 1 0 5.600V18H3zM21 6h-6.500v1.500a5 5 0 0 1 0 9V18H21z",
    at: [-1.4, -10.4],
    sight: [-1.4, 0.3, -10.4],
    hangs: [X, 2.8, Z],
  } as const;
  #idle = 0;
  #hints = 0;
  #rang = false;
  #flash = 0;
  #made: Made[] = [];

  constructor(sound: (name: Sounds) => void, behind: T.Texture, light: boolean) {
    this.#sound = sound;
    const make = (which: 0 | 1, shape: T.BufferGeometry, pale: boolean) => {
      const m = new T.Mesh(
        shape,
        new T.ShaderMaterial({
          transparent: true,
          uniforms: {
            behind: { value: behind },
            c: { value: V(...COLOURS[which]) },
            show: { value: 0 },
            lit: { value: 0 },
            far: { value: 9 },
          },
          depthWrite: !pale,
          vertexShader:
            "varying vec3 n,p;void main(){vec4 q=modelViewMatrix*vec4(position,1.);n=normalize(mat3(modelViewMatrix)*normal);p=q.xyz;gl_Position=projectionMatrix*q;}",
          // A glass tube: what is behind it, its colour at the rim, and one small window of light.
          fragmentShader: `varying vec3 n,p;uniform sampler2D behind;uniform vec3 c;uniform float show,lit,far;
void main(){vec3 N=normalize(n),V=normalize(-p);float f=1.-max(0.,dot(N,V));
 ${
   pale
     ? "gl_FragColor=vec4(mix(c,vec3(1.),.45),(.10+.9*smoothstep(.2,.9,f))*show);"
     : `vec3 b=texture2D(behind,gl_FragCoord.xy/vec2(textureSize(behind,0))-N.xy*.02).rgb,x=b*.62*mix(vec3(1.),c,.55)+c*(.13+.16*N.y+.35*lit);x+=c*smoothstep(.22,.95,f)*.95+mix(c,vec3(1.),.65)*smoothstep(.55,.95,f)*.55;
 x+=vec3(1.)*pow(max(0.,dot(N,normalize(vec3(-.42,.62,.66)))),38.)*.75;gl_FragColor=vec4(x*mix(1.12,.34,smoothstep(-.5,.75,-(p.z+far))),show);`
 }}`,
        }),
      );
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      m.renderOrder = pale ? 6 : 5;
      m.visible = false;
      return m;
    };
    const [one, two] = [chain(0, light), chain(1, light)];
    this.#two = [make(0, one, false), make(1, two, false)];
    this.#pale = make(1, two, true);
    this.over.add(...this.#two, this.#pale);
    this.ground.add(this.#stone.mesh);
  }
  holds(x: number, z: number, was: boolean) {
    return Math.hypot(x + 0.8, z + 10.6) < (was ? 3.4 : 2.5);
  }
  view(up: boolean): View {
    return {
      foot: [X, Z - (up ? 0.35 : 0.2)],
      yaw: YAW,
      back: up ? 9.6 : 8.2,
      high: up ? 2.7 : 2.2,
      to: [X, up ? 2.15 : 2.25, Z],
      fov: up ? 56 : 44,
    };
  }
  begin() {
    this.#is = this.#want = this.#idle = this.#hints = this.#flash = 0;
    this.#time = 0;
    this.#rang = false;
  }
  says(): Task {
    const ready = this.#ready && this.#is === this.#want;
    if (this.#want && this.#is === 1)
      return {
        name: "הם נכנסים זה לזה",
        text: "זוג כזה עוזר לתאי עצב להעביר הודעות.",
        act: "part",
        ready,
      };
    return {
      name: "לחבר שני חלבונים",
      text: this.#want
        ? "כל בליטה מוצאת את המקום שלה."
        : this.#is
          ? "ושוב כל אחד לבד."
          : this.#ready
            ? "לוחצים על הכפתור, והם נכנסים זה לזה."
            : "כל אחד הוא שרשרת ארוכה שהתקפלה. נעמדים על האבן שמאירה.",
      act: "join",
      ready,
      asks: { id: "proteins", missed: false, hints: this.#hints },
    };
  }
  act() {
    if (!this.says().ready) return;
    this.#want = this.#want ? 0 : 1;
    this.#rang = false;
    this.#idle = this.#time = 0;
    this.#sound("throw");
  }
  hint() {
    this.#hints++;
    this.#idle = 60;
    this.#time = 0;
    this.#sound("tap");
  }
  made() {
    return this.#made;
  }
  step({ dt, her, up, calm, on, here, near }: Now, { dots }: Drawn) {
    const [sx, sz] = STANDS[up ? "up" : "wide"];
    this.#stone.place(sx, sz);
    this.#ready = here && this.#stone.has(her);
    this.#time += dt;
    this.#idle += dt;
    this.#flash = Math.max(0, this.#flash - dt / 1.2);
    this.#made = [];
    this.#is =
      calm && dt ? this.#want : Math.min(1, Math.max(0, this.#is + (this.#want ? dt / JOINS : -dt / PARTS)));
    if (this.#is === 1 && !this.#rang) {
      this.#rang = true;
      this.#flash = 1;
      this.#sound("right");
    }
    const time = this.#time;
    const calls = (here || near) && !this.#want && !this.#ready;
    this.#stone.set(
      this.#ready ? 1 : calls ? 0.55 + (calm ? 0.25 : 0.45 * (0.5 + 0.5 * Math.sin(time * 3.2))) : 0,
      calls && !calm ? (time * 0.55) % 1 : -1,
      near ? 1 : mix(0.35, calls || this.#ready || !here ? 1 : 0.6, on),
    );
    const k = ease(0, 1, this.#is);
    const sway = calm ? 0 : 0.22 * Math.sin(this.#clock * 0.5);
    this.#clock += dt;
    const mid = V(X, up ? 2.7 : 2.45, Z);
    const size = up ? 0.0345 : 0.0325;
    const all = new T.Matrix4()
      .makeTranslation(mid)
      .multiply(new T.Matrix4().makeRotationY((YAW * Math.PI) / 180 + sway))
      .multiply(new T.Matrix4().makeScale(size, size, size))
      .multiply(new T.Matrix4().makeRotationZ(up ? 0.62 : 0));
    const stands = (which: 0 | 1, there: number) => {
      const { at, turn } = WAITS[up ? "up" : "wide"][which];
      const away = 1 - there;
      const round = ROUND[which];
      return all
        .clone()
        .multiply(new T.Matrix4().makeTranslation(round + at[0] * away - 5, at[1] * away, 0))
        .multiply(new T.Matrix4().makeRotationZ(turn * away))
        .multiply(new T.Matrix4().makeTranslation(-round, 0, 0));
    };
    this.#two.forEach((m, i) => {
      m.visible = on > 0.01;
      m.matrix.copy(stands(i ? 1 : 0, k));
      const u = m.material.uniforms as Record<"show" | "lit" | "far", T.IUniform<number>>;
      u.show.value = on;
      u.lit.value = this.#flash;
      u.far.value = up ? 9.7 : 8.3;
    });
    // ---- the first move, shown by a pale one until somebody makes it
    const r = calm ? 0.6 : (time % SHOWN) / SHOWN;
    const pale =
      here && !this.#want && this.#is === 0
        ? on * ease(0.04, 0.14, r) * (calm ? 1 : 1 - ease(0.72, 0.9, r))
        : 0;
    this.#pale.visible = pale > 0.01;
    this.#pale.matrix.copy(stands(1, calm ? 1 : ease(0.1, 0.55, r)));
    (this.#pale.material.uniforms.show as T.IUniform<number>).value = pale;
    if (on <= 0.003) return;
    if (this.#flash > 0 && !calm)
      for (let i = 0; i < 26; i++) {
        const e = 1 - this.#flash;
        const w = i * 2.399;
        const far = 0.4 + 1.5 * (1 - (1 - e) ** 3) * (0.6 + 0.1 * ((i * 7) % 5));
        dots.push({
          at: mid.clone().add(V(0.3, Math.sin(w) * far * 0.8, Math.cos(w) * far)),
          size: 0.045 + 0.015 * (i % 3),
          colour: COLOURS[i % 2 ? 1 : 0],
          show: on * this.#flash,
        });
      }
    if (here && !this.#want && !this.#ready && (this.#hints > 0 || this.#idle > 14))
      for (let i = 0; i < 9; i++) {
        const q = (i + (calm ? 0.5 : (time * 1.1) % 1)) / 9;
        dots.push({
          at: V(mix(her.x, sx, q), 0.12, mix(her.z, sz, q)),
          size: 0.07,
          colour: [1, 0.92, 0.72],
          show: on * ease(0.05, 0.25, q) * (1 - ease(0.85, 1, q)),
        });
      }
    if (this.#is === 1) this.#made = [{ name: "proteins", at: mid, far: 1.6, show: on }];
  }
  #clock = 0;
}
