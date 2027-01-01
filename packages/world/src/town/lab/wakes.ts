import * as T from "three";
import type { Cloud, Kind, LabUniforms, Made, Spot, Three, Told } from "./data";
import { type Dot, glassMolecules, type Molecule, type Shape } from "./glass";
import type { Drawn } from "./joins/stage";
import { cloud, flame, surface } from "./light";
import { type Called, Name, type Tag } from "./names";

const ease = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * t * (t * (6 * t - 15) + 10);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const spin = (s: number, t: number, much = 1) =>
  new T.Quaternion().setFromEuler(
    new T.Euler(
      0.35 * Math.sin(t * 0.5 + s),
      0.9 * Math.sin(t * 0.33 + s * 2),
      s * 0.7 + t * 0.16 * much * (s > 2.5 ? -1 : 1),
    ),
  );
/** How many seconds until the pool begins again, and how long a molecule takes from the depth to the top. */
const ROUND = 15;
const RISE = 3;
/** The two that lead, and the rest. */
const BIG = 0.4;
const FEW = 0.25;
/** What rises in the pool: where, from which second, and how it ends: in the cloud, spread in the air, or it stays under water. */
interface Rises {
  shape: "water" | "carbon";
  x: number;
  z: number;
  size: number;
  from: number;
  end: "cloud" | "air" | "stay";
  rest?: number;
  label?: boolean;
  spin: number;
}
const CAST: Rises[] = [
  { shape: "water", x: -1.0, z: 0.35, size: BIG, from: 1.0, end: "cloud", label: true, spin: 0.2 },
  { shape: "carbon", x: 1.0, z: 0.1, size: BIG * 0.92, from: 7.6, end: "air", label: true, spin: 1.7 },
  { shape: "water", x: 0.75, z: -0.9, size: FEW * 0.9, from: 0.4, end: "cloud", spin: 3.3 },
  { shape: "water", x: -1.7, z: 0.2, size: FEW, from: 1.9, end: "stay", rest: -0.2, spin: 2.4 },
  { shape: "carbon", x: 1.5, z: -0.2, size: FEW, from: 2.6, end: "stay", rest: -0.26, spin: 0.9 },
  { shape: "water", x: 1.75, z: 0.75, size: FEW * 1.05, from: 3.4, end: "stay", rest: -0.17, spin: 4.1 },
  { shape: "water", x: -0.6, z: -0.6, size: FEW * 0.95, from: 4.2, end: "cloud", spin: 5.4 },
  { shape: "carbon", x: -1.05, z: 0.55, size: FEW * 0.95, from: 5.4, end: "air", spin: 5.0 },
  { shape: "water", x: -0.75, z: 1.1, size: FEW, from: 6.0, end: "stay", rest: -0.3, spin: 1.2 },
  { shape: "water", x: -1.3, z: 0.7, size: FEW * 0.95, from: 6.4, end: "cloud", spin: 0.4 },
];

type Said = [name: string, text: string];
/** The second that stands still for whoever asked for less motion: everything is there, and has its name. */
const STILL: Record<Kind, number> = { pool: 12, air: 5, candle: 6, gold: 5, gate: 13 };
/** What a touch on a thing says. A sentence or two, and only when asked. */
const SAY: Record<Kind, Said | Partial<Record<Shape, Said>>> = {
  pool: {
    water: [
      "H₂O",
      "מים. חמצן אחד ושני מימנים בכל מולקולה. כשהן עולות לאוויר ומתקררות, הן נעשות טיפות קטנות: ענן.",
    ],
    carbon: ["CO₂", "פחמן דו-חמצני, הגז שבבועות של סודה. באוויר הוא מתפזר, ואי אפשר לראות אותו."],
  },
  air: [
    "O₂",
    "חמצן, מה שהגוף לוקח מהאוויר. מכל חמש מולקולות באוויר רק אחת היא חמצן. כמעט כל השאר הן חנקן, N₂.",
  ],
  candle: [
    "O₂ → CO₂ + H₂O",
    "הנר לוקח חמצן מהאוויר. מהשעווה ומהחמצן נוצרים פחמן דו-חמצני ומים, ויוצאים אור וחום.",
  ],
  gold: ["Au", "זהב. כל האטומים בו זהים, ומסודרים בשורות. הוא לא מחליד, ולכן תכשיטים עתיקים עוד מבריקים."],
  gate: ["Fe₂O₃", "חלודה. ברזל שפוגש חמצן ומים מחליד לאט, ולכן צובעים שערים."],
};

/** What is explained at each place, by the name that stands there: at the pool the water and the gas each have words of their own. */
const EXPLAINED: Record<Kind, Partial<Record<Called, Made["name"]>>> = {
  pool: { water: "water", carbon: "carbon" },
  air: { oxygen: "air" },
  candle: {}, // the whole flame, and not one of the molecules around it
  gold: { gold: "gold" },
  gate: { rust: "rust" },
};

/** A thing of the street that wakes, and what it remembers while it is awake. */
interface Thing extends Spot {
  /** How awake it is, from 0 to 1, and for how many seconds. */
  on: number;
  t: number;
  near: boolean;
  /** How near one is, as a part of the way from which it wakes. */
  d: number;
  /** The pool: which way right and front were when somebody came, and where the two that lead rise. */
  right?: T.Vector3 | null;
  front?: T.Vector3;
  high?: number;
  sky?: T.Vector3 | null;
  lead?: Partial<Record<Shape, { x: number; a: number }>>;
  /** The air: its middle, and the molecule with a name. */
  mid?: T.Vector3 | null;
  head?: T.Vector3 | null;
  /** The gate: how far the rust has come, and where on it. */
  brown?: number;
  spot?: T.Vector3 | null;
}
export interface WakesOptions extends LabUniforms {
  spots: Record<Kind, Spot>;
  /** The picture without the glass. */
  behind: T.Texture;
  /** Where iron has rusted: its middle, and how far the brown has come. */
  rust: T.IUniform<T.Vector4>;
}

/**
 * What wakes in the street of chemistry when somebody comes near, and goes quiet again behind them: the pool, the air, a
 * candle, the gold and an iron gate. From far each of them is an ordinary thing of the street. All the balls of all of
 * them are drawn in one go (glass.ts).
 */
export function wakes({ spots, mirror: mir, mirrored: mv, low, behind, rust }: WakesOptions) {
  const over = new T.Scene();
  const under = new T.Group();
  const glass = glassMolecules({ behind, max: 110 });
  const names = Array.from({ length: 6 }, () => new Name());
  /** Where the right of the picture is, and where one looks. */
  const R = new T.Vector3();
  const E = new T.Vector3();
  const UP = new T.Vector3(0, 1, 0);
  over.add(glass.group, ...names.map((n) => n.o));
  const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
  const things = Object.entries(spots).map(
    ([k, s]) => [k as Kind, { ...s, on: 0, t: 0, near: false, d: 9 } as Thing] as const,
  );
  // They are there from the beginning, though nobody sees them yet: a program that the graphics chip builds later stops the game.
  const pond = surface({ at: spots.pool.at, r: spots.pool.r ?? 1, mir, mv, low });
  const puff = cloud();
  const fire = flame();
  puff.m.visible = false;
  fire.m.visible = false;
  under.add(pond.m);
  over.add(puff.m, fire.m);
  /** Everything of this picture. */
  let list: Molecule[] = [];
  let dots: Dot[] = [];
  let tags: Tag[] = [];
  let fresh: Made[] = [];
  /** The picture is wider than high. */
  let wide = false;
  /** How much of the cloud over the pool is there, from 0 to 1. */
  let gathered = 0;
  /** Where the eye is, and where the player stands. */
  let eye = new T.Vector3();
  let her = new T.Vector3();

  /** Somebody brings the oxygen and the water to the gate, so they don't come out of the air. */
  let brought = false;
  const DO: Record<Kind, (s: Thing, dt: number, cam: T.PerspectiveCamera) => void> = {
    pool(s, dt, cam) {
      const { u } = pond;
      u.time.value += dt;
      u.wake.value = s.on;
      u.lit.value.z = 0;
      if (s.on <= 0) {
        s.right = null;
        puff.m.visible = false;
        gathered = 0;
        return;
      }
      // Which side is right is chosen when somebody comes, and stays.
      if (!s.right) {
        s.right = R.clone();
        s.front = V(-E.x, 0, -E.z).normalize();
        s.high = wide ? 3.15 : 3.35;
        s.sky = null;
        s.lead = {};
      }
      const { right, front = E, high = 3, lead = {} } = s;
      const spread = wide ? 1 : 0.86,
        at = (x: number, y: number, z: number) =>
          V(s.at[0], s.at[1] + y, s.at[2])
            .addScaledVector(right, x)
            .addScaledVector(front, z),
        t = s.t,
        // Where in the picture a place is: -1 its left edge, 1 its right.
        across = (q: T.Vector3) => q.project(cam).x;
      // the cloud keeps to the left of the pool, whole in the picture, and drifts softly when the picture turns
      const goal = V(s.at[0], s.at[1] + high, s.at[2]).addScaledVector(R, wide ? -1.7 : -0.95),
        edge = 1 - (wide ? 0.2 : 0.5),
        is = across(goal.clone()),
        inside = Math.min(edge, Math.max(-edge, is)),
        metre = across(goal.clone().add(R)) - is;
      goal.addScaledVector(R, Math.min(2.5, Math.max(-2.5, (inside - is) / Math.max(0.05, metre))));
      for (
        let i = 0;
        i < 12 &&
        goal.y > s.at[1] + 1.8 &&
        goal
          .clone()
          .add(V(0, 0.75, 0))
          .project(cam).y > 0.94;
        i++
      )
        goal.y -= 0.12;
      s.sky = s.sky ? s.sky.lerp(goal, 1 - Math.exp(-dt * 0.9)) : goal;
      const sky = s.sky;
      const O = sky.clone().sub(V(s.at[0], s.at[1], s.at[2])),
        C = [O.dot(right), O.y, O.dot(front)] as const,
        hers = across(V(her.x, s.at[1] + 0.8, her.z));
      // where one of the two that lead rises: near its place, inside the picture with room for its name, and not behind her
      const clear = (m: Rises) => {
        let best: [cost: number, x: number] = [9e9, 0];
        for (let i = -8; i <= 8; i++) {
          const x = i * 0.2,
            q = across(at(x, 0.6, m.z)),
            out = Math.max(0, -(wide ? 0.85 : 0.7) - q, q - (wide ? 0.72 : 0.42)),
            hid = Math.max(0, (wide ? 0.13 : 0.3) - Math.abs(q - hers)),
            cost = Math.abs(x - m.x * spread) * 0.12 + out * 9 + hid * 4;
          if (cost < best[0]) best = [cost, x];
        }
        return best[1];
      };
      const place = (m: Rises, a: number) => {
        const l = lead[m.shape] ?? { x: clear(m), a: 0 };
        lead[m.shape] = l;
        if (a < l.a) l.x = clear(m); // a new one begins
        l.a = a;
        if (a < RISE * 0.7) l.x += (clear(m) - l.x) * (1 - Math.exp(-dt * 2));
        return l.x;
      };
      let ring = 0,
        fed = 0;
      for (const m of CAST) {
        const stay = m.end === "stay";
        if (t < m.from) continue;
        const a = stay ? t - m.from : (t - m.from) % ROUND,
          x = m.label ? place(m, a) : m.x * spread,
          up = ease(0, RISE * 1.12, a);
        let y = mix(-1.05, stay ? (m.rest ?? 0) : 0.02, up),
          px = x + 0.05 * Math.sin(a * 0.9 + m.spin),
          z = m.z,
          size = m.size * (!m.label ? 1 : wide ? 1.1 : 1.25) * mix(0.55, 1, ease(0.3, RISE, a)),
          show = ease(0, 1.1, a) * (stay ? 0.8 : 1),
          blur = 1 - ease(0.7, RISE * 0.96, a) * (stay ? 0.86 : 1),
          deep = stay ? 0.72 : 1 - ease(RISE * 0.82, RISE * 1.12, a);
        if (stay) y += 0.035 * Math.sin(a * 1.1 + m.spin);
        const b = a - RISE;
        if (!stay && b > -0.2 && b < 3 && ring < 4) {
          const q = at(x, 0, m.z);
          u.rings.value[ring++]?.set(
            q.x - s.at[0],
            q.z - s.at[2],
            u.time.value - b - 0.12,
            (m.label ? 1 : 0.6) * s.on,
          );
          const k = ease(-0.2, 0.05, b) * (1 - ease(0.05, 0.9, b)) * (m.label ? 1 : 0.5) * s.on;
          if (k > u.lit.value.z) u.lit.value.set(q.x - s.at[0], q.z - s.at[2], k);
        }
        if (!stay && b > 0) {
          const l = m.end === "cloud" ? 3.9 : 4.0,
            k = Math.min(1, b / l),
            e = k * k * (1.6 - 0.6 * k);
          if (m.end === "cloud") {
            px =
              mix(px, C[0] + 0.14 * Math.sin(m.spin), ease(0.08, 1, k)) +
              Math.sin(k * Math.PI) * 0.22 * spread;
            y = mix(y, C[1] - 0.12, e * (2 - e) * 0.35 + e * 0.65);
            fed = Math.max(fed, ease(l - 0.5, l, b) * (1 - ease(l, l + 1.6, b)));
          } else {
            px += 0.14 * Math.sin(b * 0.9) * spread;
            y += 1.5 * e;
          }
          z = mix(z, m.end === "cloud" ? C[2] : 0, ease(0, 1, k));
          size *= mix(1, m.end === "cloud" ? 0.42 : 0.5, ease(0.25, 1, k));
          show *= 1 - ease(m.end === "cloud" ? 0.86 : 0.5, 1, k);
          blur = 0.75 * ease(m.end === "cloud" ? 0.84 : 0.55, 1, k);
          if (m.end === "air")
            for (let i = 0; i < 9; i++) {
              const g = ease(0.5 + i * 0.03, 0.72 + i * 0.02, k) * (1 - ease(0.78, 1, k));
              if (g > 0.01)
                dots.push({
                  at: at(
                    px + Math.sin(i * 2.4 + b * 0.3) * (0.08 + 0.3 * k) * 0.8,
                    y + Math.cos(i * 1.9) * 0.14 + 0.25 * (k - 0.5) * (i % 3),
                    0,
                  ),
                  size: 0.012 + 0.006 * (i % 3),
                  colour: [0.8, 0.95, 1],
                  show: g * 0.8 * s.on,
                });
            }
          if (m.label)
            tags.push({
              name: m.shape,
              at: at(px, y, z),
              far: size * 1.25,
              show: ease(0.35, 1, b) * (1 - ease(2.3, 3.1, b)) * s.on,
            });
        }
        // when nobody is near they sink back and fade
        const gone = 1 - s.on;
        y -= gone * (y < 0.1 ? 0.5 : 0);
        if (y < 0) y *= 0.34; // under water a thing looks less deep than it is
        list.push({
          shape: m.shape,
          at: at(px, y, z),
          turn: spin(m.spin, t),
          size,
          show: show * s.on,
          blur: Math.max(blur, gone * 0.8),
          deep,
          light: 1,
        });
      }
      for (; ring < 4; ring++) u.rings.value[ring]?.setZ(-99);
      for (let i = 0; i < 20; i++) {
        const an = i * 2.399,
          q = 0.3 + 1.7 * Math.sqrt((i + 0.5) / 20);
        dots.push({
          at: V(
            s.at[0] + Math.cos(an) * q + 0.06 * Math.sin(t * 0.3 + i),
            s.at[1] - 0.16 + 0.03 * Math.sin(t * 0.4 + i * 1.7),
            s.at[2] + Math.sin(an) * q,
          ),
          size: 0.045 + 0.03 * (i % 3),
          colour: i % 4 ? [0.7, 0.98, 1] : [1, 0.5, 0.42],
          show: s.on * ease(0, 2, t) * (0.28 + 0.24 * Math.sin(t * 0.8 + i * 2.1)),
        });
      }
      // the first drops make it: it is not there before them
      const grow = ease(5.4, 13, t) * s.on,
        c = puff;
      gathered = grow;
      c.m.visible = grow > 0.005;
      c.m.position.copy(sky);
      c.m.position.y += 0.05 * Math.sin(t * 0.4);
      c.m.scale.setScalar(wide ? 0.98 : 0.8);
      c.u.grow.value = grow;
      c.u.fed.value = fed;
      c.u.time.value = t;
    },
    // most of the air is nitrogen: of every five molecules about one is oxygen
    air(s, dt) {
      if (s.on <= 0) {
        s.mid = s.head = null;
        return;
      }
      s.mid ??= V(her.x, s.at[1], her.z).addScaledVector(V(E.x, 0, E.z).normalize(), 0.9);
      // the one with the name floats beside her, inside the picture, with room for its letters
      const beside = V(her.x, s.at[1] + 0.35, her.z)
        .addScaledVector(V(E.x, 0, E.z).normalize(), 1.0)
        .addScaledVector(R, wide ? 1.0 : 0.62);
      if (s.head) s.head.lerp(beside, 1 - Math.exp(-dt * 1.8));
      else s.head = beside;
      for (let i = 0; i < 15; i++) {
        const an = i * 2.399 + s.t * 0.035 * (i % 2 ? 1 : -1),
          q = 0.5 + (s.r ?? 1) * Math.sqrt((i + 0.5) / 15),
          o = i % 5 === 2,
          lead = i === 2,
          k = ease(0.1 * i, 0.1 * i + 1.6, s.t) * s.on,
          p = lead
            ? s.head.clone().add(V(0.07 * Math.sin(s.t * 0.6), 0.1 * Math.sin(s.t * 0.5), 0))
            : V(
                s.mid.x + Math.cos(an) * q,
                s.at[1] + 1.0 * Math.sin(i * 1.9) + 0.12 * Math.sin(s.t * 0.5 + i),
                s.mid.z + Math.sin(an) * q,
              ),
          away = p.distanceTo(eye),
          far = lead ? 0 : Math.max(ease(5, 11, away), 1 - ease(1.6, 3.4, away)); // very near to the eye it only softens the picture
        list.push({
          shape: o ? "oxygen" : "nitrogen",
          at: p,
          turn: spin(i * 1.3, s.t * 1.4, 1.6),
          size: lead ? 0.42 : o ? 0.3 : 0.26,
          show: k * (lead ? 1 : 0.95 - 0.35 * far),
          blur: Math.max(1 - k, 0.55 * far),
          deep: 0,
          light: 1,
        });
        if (lead) tags.push({ name: "oxygen", at: p, far: 0.4, show: ease(1.6, 2.6, s.t) * s.on });
      }
    },
    // the flame takes oxygen from the air, and gives back carbon dioxide and water
    candle(s, dt) {
      fire.m.visible = s.on > 0.01;
      fire.m.position.set(...s.at);
      fire.m.scale.setScalar(0.62);
      fire.u.on.value = ease(0, 0.9, s.t) * s.on;
      fire.u.time.value += dt;
      if (s.on <= 0) return;
      for (let i = 0; i < 9; i++) {
        const l = 5.4,
          a = s.t - 0.8 - i * 0.62;
        if (a < 0) continue;
        const k = (a % l) / l,
          n = Math.floor(a / l),
          an = i * 2.399 + n * 1.1,
          into = i % 3 !== 0,
          lead = i === 1 || i === 3;
        if (into) {
          const q = 1.35 * (1 - ease(0, 1, k)) + 0.05,
            // the one with a name comes from the right, so its letters never stand on the flame
            p = lead
              ? V(...s.at)
                  .addScaledVector(R, q * 0.8)
                  .add(V(0, -0.1 + 0.45 * (1 - k), 0))
              : V(
                  s.at[0] + Math.cos(an) * q,
                  s.at[1] - 0.25 + 0.5 * Math.sin(i * 2.1) * (1 - k),
                  s.at[2] + Math.sin(an) * q,
                );
          list.push({
            shape: "oxygen",
            at: p,
            turn: spin(i, s.t, 2),
            size: lead ? 0.17 : 0.12,
            show: ease(0, 0.2, k) * (1 - ease(0.88, 1, k)) * s.on,
            blur: Math.max(1 - ease(0, 0.25, k), 0),
            deep: 0,
            light: 1,
          });
          if (lead)
            tags.push({
              name: "oxygen",
              at: p,
              far: 0.2,
              show: ease(0.12, 0.25, k) * (1 - ease(0.7, 0.86, k)) * s.on,
            });
        } else {
          const shape: Called & Shape = (i / 3 + n) % 2 ? "carbon" : "water",
            p = V(
              s.at[0] + 0.22 * Math.sin(k * 5 + i),
              s.at[1] + 0.35 + 1.5 * k,
              s.at[2] + 0.18 * Math.cos(k * 4 + i),
            );
          list.push({
            shape,
            at: p,
            turn: spin(i + n, s.t, 1),
            size: 0.15,
            show: ease(0, 0.16, k) * (1 - ease(0.7, 1, k)) * s.on,
            blur: Math.max(1 - ease(0, 0.2, k), ease(0.65, 1, k) * 0.8),
            deep: 0,
            light: 1,
          });
          if (lead)
            tags.push({
              name: shape,
              at: p,
              far: 0.22,
              show: ease(0.16, 0.3, k) * (1 - ease(0.6, 0.78, k)) * s.on,
            });
        }
      }
    },
    // the atoms of gold stand in rows, one beside the other, as in every piece of it
    gold(s) {
      if (s.on <= 0) return;
      const a = 0.25,
        turn = new T.Quaternion().setFromAxisAngle(UP, s.t * 0.22),
        P: T.Vector3[] = [];
      for (let x = -1; x <= 1; x++)
        for (let y = -1; y <= 1; y++)
          for (let z = -1; z <= 1; z++) if ((x + y + z + 3) % 2 === 0) P.push(V(x, y, z));
      P.forEach(({ x, y, z }, i) => {
        const k = ease(0.3 + i * 0.09, 1.8 + i * 0.09, s.t) * s.on,
          p = V(x * a, y * a, z * a)
            .applyQuaternion(turn)
            .multiplyScalar(mix(0.25, 1, k))
            .add(V(s.at[0], s.at[1] - 0.8 * (1 - k), s.at[2]));
        list.push({ shape: "gold", at: p, turn, size: 0.31, show: k, blur: 1 - k, deep: 0, light: 1 });
      });
      tags.push({ name: "gold", at: V(...s.at), far: 0.62, show: ease(2.4, 3.3, s.t) * s.on });
    },
    // iron, and the oxygen of the air that comes to it: together they are rust. Where the oxygen lands the gate itself turns brown, and the brown spreads
    gate(s) {
      const T_ = s.t % 17;
      // what has rusted stays until she has gone
      s.brown =
        s.on > 0
          ? Math.max(
              s.brown ?? 0,
              Math.min(
                brought ? 2.6 : 1.5,
                (brought ? 2.5 : 1.2) * ease(5, 12.5, T_) + 0.3 * Math.floor(s.t / 17),
              ),
            )
          : 0;
      // on the bars it stands exactly behind the atoms, from wherever she looks
      if (s.brown <= 0) s.spot = null;
      else if (!s.spot) {
        const a = V(s.at[0], s.at[1] + 0.12, s.at[2]).addScaledVector(V(...(s.out ?? s.at)), 0.16),
          d = a.clone().sub(eye),
          o = V(...(s.out ?? s.at)),
          far =
            V(...s.at)
              .addScaledVector(o, -0.2)
              .sub(eye)
              .dot(o) / d.dot(o);
        s.spot = eye.clone().addScaledVector(d, far);
      }
      if (s.spot) rust.value.set(s.spot.x, s.spot.y, s.spot.z, s.brown * ease(0, 0.8, s.on));
      else rust.value.setW(0);
      if (s.on <= 0) return;
      const side = V(...(s.side ?? s.at)),
        out = V(...(s.out ?? s.at)),
        a = 0.3, // the size of everything here, as that of the molecules of the air
        at = (x: number, y: number, z: number) =>
          V(...s.at)
            .addScaledVector(side, x * a)
            .addScaledVector(UP, y * a + 0.12)
            .addScaledVector(out, z * a + 0.16),
        end = 1 - ease(15.6, 16.8, T_),
        still = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), out);
      for (let i = 0; i < 4; i++) {
        const k = ease(0.3 + i * 0.12, 1.6 + i * 0.12, T_) * s.on * end;
        list.push({
          shape: "iron",
          at: at((i % 2 ? 1 : -1) * 1.25, (i >> 1 ? 1 : -1) * 1.0, 0),
          turn: still,
          size: a,
          show: k,
          blur: 1 - k,
          deep: 0,
          light: 1,
        });
      }
      const HOME: Three[][] = [
        [
          [0, 1.0, 0],
          [0, -1.0, 0],
        ],
        [
          [-1.25, 0, 0],
          [1.25, 0, 0],
        ],
        [
          [0, 0, 0.45],
          [0, 0, -0.45],
        ],
      ];
      for (let i = 0; i < 3; i++) {
        const go = ease(3 + i * 1.5, 6.5 + i * 1.5, T_),
          part = ease(0.72, 1, go),
          from: Three = brought
            ? [(i - 1) * 2.6 - 0.5, 0.3 + i * 0.9, 2.4]
            : [(i - 1) * 4.6 + 1.2, 3.4 + i + 0.2 * Math.sin(s.t + i), 3],
          p = at(mix(from[0], 0, go), mix(from[1], 0, go), mix(from[2], 1.2, go)),
          k = ease(1.6 + i * 0.4, 2.8 + i * 0.4, T_) * s.on * end;
        if (part < 0.02)
          list.push({
            shape: "oxygen",
            at: p,
            turn: spin(i * 2, s.t, 1.4),
            size: 0.24,
            show: k,
            blur: 1 - k,
            deep: 0,
            light: 1,
          });
        else
          for (const h of HOME[i] ?? [])
            list.push({
              shape: "one",
              at: p.clone().lerp(at(...h), part),
              turn: still,
              size: 0.25,
              show: k,
              blur: 0,
              deep: 0,
              light: 1,
            });
        if (i === 0) tags.push({ name: "oxygen", at: p, far: 0.24, show: k * (1 - ease(0.6, 0.8, go)) });
      }
      const all = ease(9.4, 10.6, T_) * s.on * end;
      if (all > 0.01)
        list.push({
          shape: "rust",
          lines: true,
          at: at(0, 0, 0),
          turn: still,
          size: a,
          show: all,
          blur: 1 - all,
          deep: 0,
          light: 1,
        });
      // Until it rusts it is iron.
      tags.push({
        name: "Fe",
        at: at(brought ? 1.9 : 1.25, 0, 0),
        far: 0.14,
        show: ease(0.2, 1.2, T_) * (1 - ease(9.2, 10, T_)) * s.on * end,
        up: 0.42,
      });
      tags.push({
        name: "rust",
        at: at(brought ? 1.9 : 1.25, 0, 0),
        far: 0.14,
        show: ease(10.2, 11.2, T_) * s.on * end,
        up: 0.42,
      });
    },
  };

  /**
   * One picture on: `at` is where the player stands, `w` and `h` are the pixels of the page, and `ratio` how many real ones
   * each of those has. `more` is drawn with it, and when it is
   * `quiet` nothing else wakes. For `calm` a thing wakes too, and stands still at a moment that shows it. Says whether there is anything to draw over the picture.
   */
  const step = (
    dt: number,
    at: T.Vector3,
    cam: T.PerspectiveCamera,
    [w, h, ratio]: [w: number, h: number, ratio: number],
    calm: boolean,
    more: Drawn,
    quiet: boolean,
    /** Where the gate is in the story of somebody who brings it oxygen and water, in seconds. */
    gate: number | null,
  ) => {
    list = [];
    dots = [];
    tags = [];
    fresh = [];
    wide = w >= h;
    her = at;
    eye = cam.position;
    cam.updateMatrixWorld();
    R.setFromMatrixColumn(cam.matrixWorld, 0);
    cam.getWorldDirection(E);
    brought = gate !== null;
    // One thing leads: only what one is nearest to wakes.
    let first: Thing | undefined;
    for (const [, s] of things) {
      if (quiet || brought) break;
      s.d = Math.hypot(at.x - s.at[0], at.z - s.at[2]) / (s.far + (s.near ? 0.8 : 0));
      if (s.d < (first?.d ?? 1)) first = s;
    }
    for (const [key, s] of things) {
      const told = key === "gate" && gate !== null;
      s.near = told || s === first;
      s.on = Math.min(1, Math.max(0, s.on + (s.near ? dt / 1.3 : -dt / 1.7)));
      s.t = told ? gate : s.on > 0 ? (calm ? STILL[key] : s.t + dt) : 0;
      const from = list.length;
      const named = tags.length;
      if (s.on > 0 || key === "pool" || key === "candle") DO[key](s, dt, cam);
      for (const m of list.slice(from)) m.key = key;
      for (const { name, at, far, show } of tags.slice(named)) {
        const about = EXPLAINED[key][name as Called];
        if (about && show > 0.01) fresh.push({ name: about, at, far, show });
      }
      if (key === "candle" && s.on > 0)
        fresh.push({ name: "candle", at: new T.Vector3(...s.at), far: 0.2, show: s.on });
    }
    // The clearest names first, and three at most.
    tags.sort((a, b) => b.show - a.show);
    tags = [...more.tags.filter((t) => t.show > 0.01), ...tags.slice(0, 3)];
    list.push(...more.list);
    dots.push(...more.dots);
    glass.set(list, dots, cam, w * ratio, h * ratio);
    fresh.sort((a, b) => b.show - a.show);
    names.forEach((n, i) => {
      const tag = tags[i];
      if (tag) n.set(tag, R, cam, h);
      else n.o.visible = false;
    });
    return list.length + dots.length > 0;
  };
  /** What stands at a point of the screen (from 0 to 1, from the left and from the top), if it is awake. */
  const tap = (x: number, y: number, cam: T.PerspectiveCamera): Told | null => {
    let best: Molecule | undefined;
    let near = 0.11;
    for (const m of list) {
      if (m.show < 0.3) continue;
      const p = m.at.clone().project(cam);
      const d = Math.hypot((p.x * 0.5 + 0.5 - x) * cam.aspect, 0.5 - p.y * 0.5 - y);
      if (p.z < 1 && d < near) [best, near] = [m, d];
    }
    if (!best?.key) return null;
    const all = SAY[best.key as Kind];
    const said = Array.isArray(all) ? all : typeof best.shape === "string" ? all[best.shape] : null;
    return said ? { key: best.key, name: said[0], text: said[1] } : null;
  };
  /** The cloud over the pool, once there is enough of it to be seen as one. */
  const sky = (): Cloud | null => {
    if (gathered < 0.6) return null;
    const { x } = puff.m.scale;
    return { at: puff.m.position, wide: 1.2 * x, low: 0.38 * x };
  };
  return {
    over,
    under,
    /** The water of the pool. It shows the mirror, so it can't be drawn into it. */
    pond: pond.m,
    step,
    tap,
    cloud: sky,
    /** What has just come about, the clearest first. */
    made: (): readonly Made[] => fresh,
    near: (key: string) => things.some(([k, s]) => k === key && s.near),
    dispose() {
      for (const n of names) n.dispose();
    },
  };
}
