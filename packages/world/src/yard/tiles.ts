import {
  Color,
  DataTexture,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  RGBAFormat,
  ShaderMaterial,
  Vector4,
} from "three";
import { isOn, leftOf, NEAR, type Outline, STAGE, type Tile, type YardState } from "./ground";

/** How many tiles the picture of the ground is wide and deep, and where the floor starts in it. */
const N = 28;
const FROM = 9;

export interface TilePaint {
  inked: boolean;
  /** The floor while it is dark, the line around it, and the light that has no room. */
  dark: string;
  line: string;
  spill: string;
}

const fragment = /* glsl */ `
#include <common>
uniform sampler2D state, more;
uniform float seams, time, still, inked, party;
uniform vec3 color, dark, edge, spill;
uniform vec4 cutting;
uniform float cut;
/** The part of the picture that is on the stage, and the tubes of light behind it that the glass shows. */
uniform vec4 stage;
uniform vec3 tubes[9];
uniform float bright;
/** A shape with sides that lean: its corners, a part of it that slides, its twin, how far up the light is in it, and the line of its height. */
uniform vec2 poly[4], part[4], twin[4];
uniform int polyN, partN, twinN;
uniform float reach, there, over;
uniform vec4 tall;
varying vec2 vAt;
#define N ${N}.0
/** How far a point is from the sides of a shape, and below 0 inside of it. */
float away(vec2 p, vec2 dots[4], int n) {
  float d = 1e3;
  bool inside = false;
  for (int i = 0; i < 4; i++) {
    if (i >= n) break;
    vec2 a = dots[i], b = i + 1 < n ? dots[i + 1] : dots[0];
    vec2 e = b - a, w = p - a;
    d = min(d, length(w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0)));
    if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside ? -d : d;
}
/** A line of dashes that ends well on both sides. */
float dashes(vec2 p, vec2 a, vec2 b, float soft) {
  vec2 e = b - a;
  float l = length(e), t = clamp(dot(p - a, e) / (l * l), 0.0, 1.0);
  float n = floor(l * 1.6) + 0.5;
  return smoothstep(0.045 + soft, 0.045 - soft, length(p - a - e * t)) * step(fract(t * n), 0.55);
}
vec4 at(sampler2D of, vec2 cell) { return texture2D(of, (cell + 0.5) / N); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
/** The distance to the nearest place where the floor ends. */
float outline(vec2 cell, vec2 f, float on) {
  float d = 1e3;
  if (at(state, cell + vec2(-1, 0)).r != on) d = min(d, f.x);
  if (at(state, cell + vec2(1, 0)).r != on) d = min(d, 1.0 - f.x);
  if (at(state, cell + vec2(0, -1)).r != on) d = min(d, f.y);
  if (at(state, cell + vec2(0, 1)).r != on) d = min(d, 1.0 - f.y);
  if (at(state, cell + vec2(-1, -1)).r != on) d = min(d, length(f));
  if (at(state, cell + vec2(1, -1)).r != on) d = min(d, length(f - vec2(1, 0)));
  if (at(state, cell + vec2(-1, 1)).r != on) d = min(d, length(f - vec2(0, 1)));
  if (at(state, cell + vec2(1, 1)).r != on) d = min(d, length(f - 1.0));
  return d;
}
/** How much light falls here from the tiles around. */
float around(vec2 p) {
  float sum = 0.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 cell = floor(p) + vec2(x, y);
      vec4 s = at(state, cell);
      float d = length(max(abs(p - cell - 0.5) - 0.5, 0.0));
      sum += max(s.g, s.b) * exp(-d * 3.4) * step(0.001, d);
    }
  return min(1.0, sum * 0.45);
}
void main() {
  if (vAt.x < stage.x || vAt.y < stage.y || vAt.x > stage.z || vAt.y > stage.w) discard;
  vec2 cell = floor(vAt), f = vAt - cell;
  vec4 s = at(state, cell);
  vec4 m = at(more, cell);
  float P = 1e3, S = 1e3, Q = 1e3;
  if (polyN > 0) {
    P = away(vAt, poly, polyN);
    if (partN > 0) S = away(vAt, part, partN);
    if (twinN > 0) Q = away(vAt, twin, twinN);
    s.r = step(min(P, S), 0.0);
    s.g = s.r * smoothstep(0.05, -0.05, vAt.y - reach);
    s.b *= 1.0 - s.r;
    m.r *= s.r;
  }
  float px = fwidth(vAt.x) * 0.7, py = fwidth(vAt.y) * 0.7;
  float pp = max(px, py);
  vec2 d = min(f, 1.0 - f);
  float near = min(d.x, d.y);
  float full = max(s.g, s.b);
  float alone = max(max(seams, m.b * s.r), max(full, max(m.r, s.a)));
  // On the floor itself the lines are what one counts by, so they are wider there.
  float thick = 0.018 + 0.012 * s.r;
  float seam = (1.0 - min(smoothstep(thick - px, thick + px, d.x), smoothstep(thick - py, thick + py, d.y)));
  float line = polyN > 0 ? min(abs(P), abs(S)) : outline(cell, f, s.r);
  float border = smoothstep(0.075 + pp, 0.075 - pp, line);
  float pair = twinN == 0 ? 0.0 : there;
  float high = polyN > 0 && tall.y != tall.w ? dashes(vAt, tall.xy, tall.zw, pp) * step(min(P, S), 0.08) : 0.0;
  // The line that divides the floor.
  vec2 along = cutting.zw - cutting.xy;
  float part = 1e3;
  if (cut > 0.0) {
    vec2 g = along * min(cut, 1.0);
    part = length(vAt - cutting.xy - g * clamp(dot(vAt - cutting.xy, g) / max(dot(g, g), 1e-4), 0.0, 1.0));
  }
  float divide = smoothstep(0.07 + pp, 0.07 - pp, part);
  float beat = still > 0.5 ? 0.75 : 0.5 + 0.5 * sin(time * 5.0);
  if (inked > 0.5) {
    float slant = vAt.x + vAt.y;
    float hatch = smoothstep(0.30, 0.22, abs(fract(slant * 5.0) - 0.5));
    // What has no room is crossed out.
    float crossed = smoothstep(0.085 + pp, 0.085 - pp, min(abs(f.x - f.y), abs(f.x + f.y - 1.0)) * 0.707);
    float dot_ = smoothstep(0.17 + pp, 0.17 - pp, length(f - 0.5));
    float inside = step(0.07, near);
    float ink = max(border * max(s.r, 0.75), seam * alone * 0.8 * max(s.r, s.b));
    ink = max(ink, inside * hatch * s.g);
    ink = max(ink, inside * crossed * s.b);
    ink = max(ink, dot_ * s.a * (1.0 - full));
    ink = max(ink, step(near, 0.16) * step(0.07, near) * m.r * beat);
    ink = max(ink, max(divide, high));
    // The twin is only a line drawing, with thin lines the other way.
    float thin = smoothstep(0.16, 0.10, abs(fract((vAt.x - vAt.y) * 2.5) - 0.5));
    float far_ = step(Q, 0.0) * step(vAt.y, over);
    ink = max(ink, pair * step(Q, 0.0) * step(0.07, near) * max(thin * 0.45, crossed * far_));
    ink = max(ink, pair * smoothstep(0.05 + pp, 0.05 - pp, abs(Q)));
    ink = max(ink, seam * seams * 0.28 * (1.0 - s.r));
    gl_FragColor = vec4(vec3(1.0 - ink), 1.0);
    return;
  }
  // The floor: dark glass over rows of small lamps, each tile in its own frame.
  vec2 lamp = fract(vAt * 7.0) - 0.5;
  float bead = smoothstep(0.34, 0.12, length(lamp));
  float fine = smoothstep(0.11, 0.05, pp);
  vec3 glass = dark * (0.9 + 0.35 * bead * fine);
  glass += dark * 0.7 * smoothstep(0.5, 0.0, length(f - vec2(0.3, 0.75))) * alone;
  glass = mix(glass, mix(dark * 2.6 + 0.02, vec3(0.30, 0.25, 0.48), s.r), seam * alone);
  vec3 c = glass;
  // Counted: a ring in the middle of the tile.
  float r = length(f - 0.5);
  float ring = smoothstep(0.05 + pp, 0.05 - pp, abs(r - 0.24));
  c = mix(c, mix(glass, color, 0.32), s.a * (1.0 - full));
  c += color * 1.5 * ring * s.a * (1.0 - full) + vec3(0.55) * ring * s.a * (1.0 - full);
  // A hint: the frame of the tile breathes.
  float frame = smoothstep(0.17 + pp, 0.17 - pp, near) * step(0.03, near);
  c += (vec3(0.65) + color * 0.6) * frame * m.r * (0.25 + 0.75 * beat);
  // Light: brightest in the middle of the tile, and a white moment when it comes on.
  float wave = party * (0.5 + 0.5 * sin(time * 7.0 - (cell.x * 0.9 + cell.y * 1.3)));
  vec3 warm = mix(color, vec3(1.0, 0.75, 0.2), party * (0.5 + 0.5 * sin(time * 3.0 + cell.x * 1.7 - cell.y)));
  vec3 shine = warm * (1.15 + 0.5 * bead * fine) + vec3(0.42) * smoothstep(0.62, 0.0, r) + vec3(0.12) * wave;
  shine += vec3(1.2) * m.g;
  shine *= (1.0 - 0.62 * seam) * mix(1.0, 0.5 + 0.35 * wave, party);
  c = mix(c, shine, s.g);
  // Outside of the floor it is another light, with stripes.
  float stripe = smoothstep(0.32, 0.24, abs(fract((vAt.x + vAt.y) * 2.5) - 0.5));
  vec3 lost = spill * (0.55 + 0.55 * stripe) * (1.0 - 0.7 * seam) + vec3(0.6) * m.g;
  c = mix(c, lost, s.b * (1.0 - s.r));
  // The glass around the floor is part of the same stage, and darker. It shows the tubes behind the drums.
  c *= mix(0.62, 1.0, max(s.r, s.b));
  vec2 g = vec2(vAt.x - (stage.x + stage.z) * 0.5, stage.w - vAt.y);
  vec3 mirror = vec3(0.0);
  for (int i = 0; i < 9; i++) {
    float k = (float(i) - 4.0) * 0.36;
    float off = abs(g.x - tan(k) * (g.y * 0.75 + 1.6)) * cos(k);
    float soft = 0.10 + g.y * 0.045;
    mirror += tubes[i] * exp(-off * off / (soft * soft)) * exp(-g.y * 0.17) * smoothstep(-0.2, 0.6, g.y);
  }
  float clear_ = (1.0 - full) * (1.0 - 0.6 * seam * alone);
  c += mirror * bright * mix(0.55, 0.16, s.r) * clear_;
  c += vec3(0.050, 0.030, 0.085) * smoothstep(5.0, 0.0, g.y) * clear_;
  // The line around the floor, and what falls next to it.
  float halo = exp(-line * 5.0) * 0.3 * (1.0 - s.r) * step(line, 2.0);
  float fall = around(vAt) * (1.0 - s.r) * (1.0 - s.b);
  if (polyN > 0) fall += exp(-max(min(P, S), 0.0) * 3.4) * (1.0 - s.r) * smoothstep(0.4, -0.4, vAt.y - reach);
  c += color * (halo * 0.5 + fall * 0.55);
  c = mix(c, edge, border);
  float glow = exp(-part * 7.0) * step(0.001, cut);
  c += color * glow * 1.4;
  c = mix(c, vec3(1.0), max(divide, high * 0.9));
  if (pair > 0.0) {
    // Pale glass without light, so nobody takes it for a part of what is asked.
    float on = step(Q, 0.0) * pair;
    vec3 pale = vec3(0.34, 0.38, 0.56) * (0.55 + 0.6 * bead * fine) * (1.0 - 0.45 * seam * alone);
    vec3 wrong = spill * (0.55 + 0.55 * stripe) * (1.0 - 0.7 * seam);
    c = mix(c, mix(pale, wrong, step(vAt.y, over)), on * 0.88);
    c += vec3(0.42, 0.48, 0.75) * exp(-max(Q, 0.0) * 5.0) * 0.3 * step(0.0, Q) * pair;
    c = mix(c, vec3(0.86, 0.9, 1.0), smoothstep(0.055 + pp, 0.055 - pp, abs(Q)) * pair);
  }
  gl_FragColor = vec4(sRGBTransferOETF(vec4(c, 1.0)).rgb, 1.0);
}`;

/** Seconds until a twin or a part of a shape is where it goes to, and rows of light in a second. */
const MOVE = 1.35;
const RISE = 9;
const flat = (dots: readonly Tile[]) =>
  Array.from({ length: 4 }, (_, i) => dots[i] ?? dots[0] ?? [0, 0]).flatMap(([x, y]) => [x + FROM, y + FROM]);
/** The piece, so much of the way: a twin turns around its point, and a part slides. */
const onWay = ({ dots, turn, slide }: Outline["moves"][number], k: number): Tile[] =>
  dots.map(([x, y]) => {
    if (!turn) return [x + (slide?.[0] ?? 0) * k, y + (slide?.[1] ?? 0) * k];
    const [dx, dy] = [x - turn[0], y - turn[1]];
    const [c, s] = [Math.cos(Math.PI * k), Math.sin(Math.PI * k)];
    return [turn[0] + dx * c - dy * s, turn[1] + dx * s + dy * c];
  });

/** The twin and the part that slides, if there are any, and whether each of them is where it goes to. */
const whereTo = ({ moves, done }: Outline) =>
  (["turn", "slide"] as const).map((how) => {
    const i = moves.findIndex((m) => m[how]);
    return { move: moves[i], to: i >= 0 && i < done ? 1 : 0 };
  }) as [Move, Move];
interface Move {
  move?: Outline["moves"][number];
  to: number;
}
const smooth = (k: number) => k * k * (3 - 2 * k);
const toward = (now: number, to: number, by: number) =>
  now + Math.sign(to - now) * Math.min(Math.abs(to - now), by);

/** The floor as one plane: every tile is a dot in a small picture that says how much light is in it. */
export class Tiles {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  #state = new Uint8Array(N * N * 4);
  #more = new Uint8Array(N * N * 4);
  #maps: [DataTexture, DataTexture];
  /** Where the light goes: 0 or 1 for each tile, and how fast it is there now. */
  #to = new Float32Array(N * N * 4);
  #now = new Float32Array(N * N * 4);
  #flash = new Float32Array(N * N);
  #shown = new Float32Array(N * N);
  #seams = 1;
  /** How much the tiles of one row and one column are seen while the others aren't. */
  #edge = 0;
  #fade: YardState["tiles"] = "clear";
  #wait = 0;
  #cut = 0;
  #line: YardState["line"] = null;
  #party = 0;
  #time = 0;
  #shape: Outline | null = null;
  /** How far the twin has come and how much it is seen, how far the part slid, how far up the light is, also in the twin. */
  #way = 0;
  #seen = 0;
  #slid = 0;
  #reach = { now: 0, to: 0 };
  #over = { now: 0, to: 0 };

  constructor(paint: TilePaint, light: string) {
    const map = (data: Uint8Array) => {
      const t = new DataTexture(data, N, N, RGBAFormat);
      t.magFilter = NearestFilter;
      t.minFilter = NearestFilter;
      return t;
    };
    this.#maps = [map(this.#state), map(this.#more)];
    this.mesh = new Mesh(
      new PlaneGeometry(N, N),
      new ShaderMaterial({
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        uniforms: {
          state: { value: this.#maps[0] },
          more: { value: this.#maps[1] },
          seams: { value: 1 },
          time: { value: 0 },
          still: { value: 0 },
          party: { value: 0 },
          inked: { value: paint.inked ? 1 : 0 },
          color: { value: new Color(light) },
          dark: { value: new Color(paint.dark) },
          edge: { value: new Color(paint.line) },
          spill: { value: new Color(paint.spill) },
          poly: { value: flat([]) },
          part: { value: flat([]) },
          twin: { value: flat([]) },
          polyN: { value: 0 },
          partN: { value: 0 },
          twinN: { value: 0 },
          reach: { value: 0 },
          there: { value: 0 },
          over: { value: 0 },
          tall: { value: new Vector4() },
          cutting: { value: new Vector4() },
          cut: { value: 0 },
          stage: { value: new Vector4() },
          tubes: { value: Array.from({ length: 9 }, () => new Color(0, 0, 0)) },
          bright: { value: 1 },
        },
        vertexShader: /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = uv * ${N}.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
        fragmentShader: fragment,
      }),
    );
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.renderOrder = 0.5;
    this.mesh.frustumCulled = false;
  }
  /** Another colour of light. */
  paint(light: string) {
    (this.mesh.material.uniforms.color as { value: Color }).value.set(light);
  }
  #index([x, y]: Tile) {
    const [i, j] = [x + FROM, y + FROM];
    return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i;
  }
  /** Puts the floor on its squares of the stage. */
  place(floor: YardState["floor"]) {
    const x = leftOf(floor);
    this.mesh.position.set(x - FROM + N / 2, STAGE.top + 0.015, NEAR + FROM - N / 2);
    const [i, j] = [FROM - x - STAGE.half, FROM + NEAR];
    (this.mesh.material.uniforms.stage as { value: Vector4 }).value.set(
      i,
      j,
      i + 2 * STAGE.half,
      j + STAGE.deep,
    );
  }
  /** The colours of the tubes, which the glass shows. */
  mirror(colors: readonly Color[], bright: number) {
    const u = this.mesh.material.uniforms;
    (u.tubes as { value: Color[] }).value.forEach((c, i) => {
      c.copy(colors[i] as Color);
    });
    (u.bright as { value: number }).value = bright;
  }
  /** Shows a floor as it is. What is new comes on softly, and on another floor everything is there at once. */
  show(s: YardState, fresh: boolean) {
    this.#to.fill(0);
    this.#shown.fill(0);
    const put = (tiles: readonly Tile[], channel: number) => {
      for (const t of tiles) {
        const i = this.#index(t);
        if (i >= 0) this.#to[i * 4 + channel] = 1;
      }
    };
    this.#shape = s.shape ?? null;
    if (s.shape) {
      const { full, over } = s.shape;
      this.#reach.to = full;
      this.#over.to = over && s.spilled.length ? s.floor.h : 0;
      if (fresh) {
        const [twin, part] = whereTo(s.shape);
        this.#way = this.#seen = twin.to;
        this.#slid = part.to;
        this.#reach.now = full;
        this.#over.now = this.#over.to;
      }
      if (!over) put(s.spilled, 2);
    } else {
      for (let y = 0; y < s.floor.h; y++)
        for (let x = 0; x < s.floor.w; x++) if (isOn(s.floor, x, y)) put([[x, y]], 0);
      put(s.lit, 1);
      put(s.spilled, 2);
    }
    put(s.counted, 3);
    for (const t of s.shown) {
      const i = this.#index(t);
      if (i >= 0) this.#shown[i] = 1;
    }
    if (fresh) {
      this.#now.set(this.#to);
      this.#party = 0;
      this.#seams = s.tiles === "none" ? 0 : 1;
      this.#edge = s.tiles === "edge" ? 1 : 0;
      this.#wait = 1.4;
    }
    this.#fade = s.tiles;
    if (s.line?.from.join() !== this.#line?.from.join() || s.line?.to.join() !== this.#line?.to.join())
      this.#cut = 0;
    this.#line = s.line;
  }
  /** One more tile is full of light, inside or outside. */
  light(tile: Tile, inside: boolean) {
    const i = this.#index(tile);
    if (i < 0) return;
    const shape = this.#shape;
    if (shape && (inside || shape.over)) {
      // In a shape the light rises, row after row.
      const to = inside ? this.#reach : this.#over;
      to.to = Math.max(to.to, Math.min(tile[1] + 1, inside ? (shape.will ?? Number.POSITIVE_INFINITY) : 99));
      return;
    }
    this.#to[i * 4 + (inside ? 1 : 2)] = 1;
    this.#flash[i] = 1;
  }
  /** A tile shines for a moment. */
  spark(tile: Tile) {
    const i = this.#index(tile);
    if (i >= 0) this.#flash[i] = 1;
  }
  party(on: boolean) {
    this.#party = on ? 1 : 0;
  }

  step(dt: number, calm: boolean) {
    this.#time += dt;
    const k = calm ? 1 : 1 - Math.exp(-dt * 16);
    for (let i = 0; i < this.#now.length; i++) {
      const now = this.#now[i] as number;
      const to = this.#to[i] as number;
      this.#now[i] = Math.abs(to - now) < 0.01 ? to : now + (to - now) * k;
      this.#state[i] = Math.round((this.#now[i] as number) * 255);
    }
    this.#edge = toward(this.#edge, this.#fade === "edge" ? 1 : 0, dt * 0.9);
    for (let i = 0; i < N * N; i++) {
      this.#flash[i] = Math.max(0, (this.#flash[i] as number) - dt * 3.2);
      this.#more[i * 4] = (this.#shown[i] as number) * 255;
      this.#more[i * 4 + 2] = i % N === FROM || Math.floor(i / N) === FROM ? this.#edge * 255 : 0;
      this.#more[i * 4 + 1] = calm ? 0 : (this.#flash[i] as number) ** 2 * 255;
    }
    for (const m of this.#maps) m.needsUpdate = true;
    this.#wait = Math.max(0, this.#wait - dt);
    const seams = this.#fade === "clear" ? 1 : this.#wait ? this.#seams : 0;
    this.#seams = toward(this.#seams, seams, dt * 0.9);
    if (this.#line) this.#cut = Math.min(1, this.#cut + dt * (calm ? 9 : 2.6));
    else this.#cut = 0;
    const u = this.mesh.material.uniforms;
    const set = (name: string, value: number) => {
      (u[name] as { value: number }).value = value;
    };
    set("seams", this.#seams);
    set("time", this.#time);
    set("still", calm ? 1 : 0);
    set("party", calm ? 0 : this.#party);
    set("cut", this.#cut);
    this.#move(dt, calm);
    const { from, to } = this.#line ?? { from: [0, 0], to: [0, 0] };
    (u.cutting as { value: Vector4 }).value.set(from[0] + FROM, from[1] + FROM, to[0] + FROM, to[1] + FROM);
  }
  /** A twin turns or a part slides now. */
  get moving() {
    if (!this.#shape) return false;
    const [twin, part] = whereTo(this.#shape);
    return this.#slid !== part.to || (!!twin.to && this.#way < 1);
  }
  /** What moves beside a shape, and the light that rises in it. */
  #move(dt: number, calm: boolean) {
    const u = this.mesh.material.uniforms;
    const set = (name: string, value: number | number[]) => {
      (u[name] as { value: number | number[] }).value = value;
    };
    const shape = this.#shape;
    set("polyN", shape?.dots.length ?? 0);
    if (!shape) {
      set("partN", 0);
      return set("twinN", 0);
    }
    const [twin, part] = whereTo(shape);
    // A twin that isn't needed any more fades where it is, and a part of the shape comes back.
    this.#seen = toward(this.#seen, twin.to, calm ? 1 : dt * (twin.to ? 4 : 2.2));
    if (twin.to) this.#way = toward(this.#way, 1, calm ? 1 : dt / MOVE);
    else if (!this.#seen) this.#way = 0;
    this.#slid = toward(this.#slid, part.to, calm ? 1 : dt / MOVE);
    for (const l of [this.#reach, this.#over]) l.now = toward(l.now, l.to, calm ? 99 : dt * RISE);
    const slid = this.#slid > 0 ? part.move : undefined;
    const stays = slid?.rest ?? shape.dots;
    set("poly", flat(stays));
    set("polyN", stays.length);
    set("partN", slid?.dots.length ?? 0);
    if (slid) set("part", flat(onWay(slid, smooth(this.#slid))));
    set("twinN", twin.move && this.#way > 0 ? twin.move.dots.length : 0);
    if (twin.move) set("twin", flat(onWay(twin.move, smooth(this.#way))));
    set("there", this.#seen);
    // Without any light there isn't even the soft edge of it.
    set("reach", this.#reach.now ? this.#reach.now + FROM : -9);
    set("over", this.#over.now ? this.#over.now + FROM : -9);
    const { from, to } = shape.height ?? { from: [0, 0], to: [0, 0] };
    (u.tall as { value: Vector4 }).value.set(from[0] + FROM, from[1] + FROM, to[0] + FROM, to[1] + FROM);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    for (const m of this.#maps) m.dispose();
  }
}
