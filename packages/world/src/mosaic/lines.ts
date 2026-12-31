import { Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import { placed } from "./moves";
import { DEEP, type MosaicState, SIZE, WIDE } from "./state";
import { plain } from "./stones";

const POINTS = 4;
/** Room around the mosaic, for the light of a line at its edge. */
const OUT = 0.6;
const list = () => Array.from({ length: POINTS }, () => new Vector2());

/**
 * What the light draws on the mosaic: the sides of what is asked about, its height, and the twin that comes and turns until
 * both are a rectangle. All of it in one draw.
 */
export class Lines {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  #s: MosaicState | null = null;
  #joined = 0;
  #seen = 0;
  #full = 0;

  constructor(o: { inked: boolean; line: string; height: string; spill: string }) {
    const color = (hex: string) => ({ value: new Vector3(...plain(hex)) });
    const { unit, x0, y0 } = SIZE;
    this.mesh = new Mesh(
      new PlaneGeometry(WIDE + 2 * OUT, DEEP + 2 * OUT).rotateX(-Math.PI / 2),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        uniforms: {
          one: { value: list() },
          two: { value: list() },
          twin: { value: list() },
          n: { value: new Vector3() },
          high: { value: [new Vector4(), new Vector4()] },
          on: { value: [new Vector4(), new Vector4()] },
          highs: { value: 0 },
          seen: { value: 0 },
          there: { value: 0 },
          over: { value: 0 },
          ghost: { value: 0 },
          full: { value: 0 },
          tall: { value: 0 },
          time: { value: 0 },
          line: color(o.line),
          height: color(o.height),
          spill: color(o.spill),
          inked: { value: o.inked ? 1 : 0 },
        },
        vertexShader: /* glsl */ `
varying vec2 vAt;
void main() {
  // In units of the drawing.
  vAt = (position.xz * vec2(1.0, -1.0) + vec2(${(WIDE / 2).toFixed(3)}, ${(DEEP / 2).toFixed(3)})) / ${unit.toFixed(3)} + vec2(${x0.toFixed(1)}, ${y0.toFixed(1)});
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
        fragmentShader: /* glsl */ `
uniform vec2 one[4], two[4], twin[4];
uniform vec3 n, line, height, spill;
uniform vec4 high[2], on[2];
uniform float highs, seen, there, over, ghost, full, tall, time, inked;
varying vec2 vAt;
/** How far a point is from the sides of a shape, and below 0 inside of it. */
float away(vec2 p, vec2 dots[4], float n) {
  float d = 1e3;
  bool inside = false;
  for (int i = 0; i < 4; i++) {
    if (float(i) >= n) break;
    vec2 a = dots[i], b = float(i) + 1.0 < n ? dots[i + 1] : dots[0];
    vec2 e = b - a, w = p - a;
    d = min(d, length(w - e * clamp(dot(w, e) / max(dot(e, e), 1e-6), 0.0, 1.0)));
    if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside ? -d : d;
}
float dashes(vec2 p, vec2 a, vec2 b, float wide, float soft) {
  vec2 e = b - a;
  float l = length(e);
  if (l < 1e-3) return 0.0;
  float t = clamp(dot(p - a, e) / (l * l), 0.0, 1.0);
  float k = floor(l * 1.4) + 0.5;
  return smoothstep(wide + soft, wide - soft, length(p - a - e * t)) * step(fract(t * k), 0.58);
}
void main() {
  float soft = max(fwidth(vAt.x), fwidth(vAt.y)) * 0.8;
  vec3 c = vec3(0.0);
  float a = 0.0;
  float d1 = n.x > 0.0 ? away(vAt, one, n.x) : 1e3;
  float d2 = n.y > 0.0 ? away(vAt, two, n.y) : 1e3;
  float d = min(d1, d2);
  float t = n.z > 0.0 ? away(vAt, twin, n.z) : 1e3;
  float pulse = 0.88 + 0.12 * sin(time * 2.4);
  // The twin is only light, and what it would take too much of is in another colour.
  float in2 = smoothstep(soft, -soft, t) * there;
  vec3 paint = mix(line, spill, over);
  float hatch = step(0.5, fract((vAt.x + vAt.y) * 1.6));
  a = in2 * mix(mix(0.20, 0.55, over), mix(0.12, 0.85, hatch), inked);
  c = paint;
  // The body of the shape that the light draws, and how far it is full.
  float in1 = smoothstep(soft, -soft, d) * max(ghost, there * 0.8);
  float low = 1e3, top = -1e3;
  for (int i = 0; i < 4; i++) { if (float(i) < n.x) { low = min(low, one[i].y); top = max(top, one[i].y); } if (float(i) < n.y) { low = min(low, two[i].y); top = max(top, two[i].y); } }
  float has = step(vAt.y, mix(low - 0.1, top + 0.1, full));
  float body = in1 * mix(mix(0.24, 0.72, has * ghost), mix(0.0, 0.6, has * ghost * hatch), inked);
  vec3 gold = mix(line, vec3(1.0, 0.78, 0.36), has * ghost);
  c = mix(c, gold, body / max(body + a * (1.0 - body), 1e-4));
  a = body + a * (1.0 - body);
  // Lines with a glow around them. On paper they are only lines.
  float edge = mix(0.085, 0.12, inked);
  float glow = (1.0 - inked) * (exp(-abs(d) * 2.6) * 0.62 * pulse + 0.35 * exp(-abs(t) * 3.2) * there);
  a = max(a, glow);
  float ink2 = smoothstep(edge * 0.8 + soft, edge * 0.8 - soft, abs(t)) * there;
  c = mix(c, inked > 0.5 ? vec3(0.07) : mix(paint, vec3(1.0), 0.35), ink2);
  a = max(a, ink2 * 0.9);
  float ink = smoothstep(edge + soft, edge - soft, abs(d));
  c = mix(c, inked > 0.5 ? vec3(0.07) : mix(line, vec3(1.0), 0.72), ink);
  a = max(a, ink);
  // The height, with its right angle.
  for (int i = 0; i < 2; i++) {
    if (float(i) >= highs) break;
    vec4 h = high[i];
    float w = mix(0.055, 0.12, tall * (0.7 + 0.3 * sin(time * 5.0)));
    float s = dashes(vAt, h.xy, h.zw, w, soft);
    s = max(s, dashes(vAt, on[i].xy, on[i].zw, 0.045, soft) * 0.8);
    vec2 q = vAt - h.xy;
    float up = sign(h.w - h.y), side = on[i].x == on[i].z ? 1.0 : sign(on[i].x - on[i].z);
    vec2 r = vec2(q.x * side, q.y * up);
    float corner = max(abs(max(r.x, r.y) - 0.42), max(-min(r.x, r.y), 0.0)) - 0.035;
    s = max(s, smoothstep(soft, -soft, corner));
    c = mix(c, inked > 0.5 ? vec3(0.07) : height, s);
    a = max(a, s * (1.0 - there * 0.5));
  }
  gl_FragColor = vec4(c, a * seen);
}`,
      }),
    );
    this.mesh.renderOrder = 4;
    this.mesh.frustumCulled = false;
  }
  /** Something still moves, so its lengths wait. */
  get moving() {
    return !!this.#s && Math.abs(this.#joined - this.#s.joined) > 0.02;
  }
  show(s: MosaicState, fresh: boolean) {
    const u = this.mesh.material.uniforms as Record<string, { value: unknown }>;
    this.#s = s;
    if (fresh) {
      this.#joined = 0;
      this.#seen = 0;
      this.#full = 0;
    }
    (u.highs as { value: number }).value = s.heights.length;
    s.heights.forEach(({ from, to, on }, i) => {
      (u.high as { value: Vector4[] }).value[i]?.set(from[0], from[1], to[0], to[1]);
      const [a, b] = on ?? [from, from];
      (u.on as { value: Vector4[] }).value[i]?.set(a[0], a[1], b[0], b[1]);
    });
  }
  step(dt: number, calm: boolean) {
    const s = this.#s;
    if (!s) return;
    const u = this.mesh.material.uniforms as Record<string, { value: never }>;
    const set = (name: string, v: number) => {
      (u[name] as { value: number }).value = v;
    };
    const near = (now: number, to: number, fast: number) =>
      calm ? to : now + Math.min(dt * fast, Math.max(-dt * fast, to - now));
    this.#joined = near(this.#joined, s.joined, s.joined < this.#joined ? 2.4 : 0.85);
    // A part that has its colour needs no line around it any more.
    this.#seen = near(this.#seen, s.ghost || !(s.all || s.whole) ? 1 : 0, 2.4);
    this.#full = near(this.#full, s.ghost && s.full ? 1 : 0, 1.2);
    // Softly at the beginning and at the end of every step.
    const whole = Math.floor(this.#joined);
    const k = this.#joined - whole;
    const soft = whole + k * k * (3 - 2 * k);
    const put = (name: string, dots: readonly (readonly [number, number])[] | null | undefined) => {
      const v = (u[name] as { value: Vector2[] }).value;
      dots?.forEach((d, i) => {
        v[i]?.set(d[0], d[1]);
      });
      return dots?.length ?? 0;
    };
    const [a, b] = s.shapes;
    const now = a && s.moves ? placed(a, s.moves, soft) : { own: a, twin: null };
    (u.n as { value: Vector3 }).value.set(put("one", now.own), put("two", b), put("twin", now.twin));
    set("there", Math.min(1, this.#joined * 3));
    set("over", s.over ? 1 : 0);
    set("ghost", s.ghost ? 1 : 0);
    set("full", this.#full);
    set("tall", s.tall ? 1 : 0);
    set("seen", this.#seen);
    set("time", calm ? 0 : (u.time as { value: number }).value + dt);
    this.mesh.visible = this.#seen > 0.01;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
