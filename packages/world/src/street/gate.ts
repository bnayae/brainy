import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector3,
} from "three";
import type { Blob3D } from "./load";

/**
 * The gate to another place of the world: a stage door, with the lights of the stage behind it.
 * The model was painted beforehand (packages/world/model/gate.py). What moves is drawn here, around the same point.
 */
export interface GatePaint {
  /** Drawn with ink on paper. */
  inked: boolean;
  /** The lights, from left to right. */
  lights: readonly [string, string, string, string];
}

/** The opening, in metres around the middle of the gate: how wide and how high it is, and how far back. */
const DOOR = { wide: 1.98, low: 0.16, high: 3.4, back: -0.33 };
/** Where the model of the projectors ends and their beams start: x, y, z, and how far they turn sideways. */
const LAMPS = [
  { x: -1.05, y: 3.08, z: 0.15, turn: 0.16, light: 0 },
  { x: -0.36, y: 3.08, z: 0.15, turn: 0.05, light: 1 },
  { x: 0.36, y: 3.08, z: 0.15, turn: -0.05, light: 2 },
  { x: 1.05, y: 3.08, z: 0.15, turn: -0.16, light: 3 },
] as const;
/** The tiles of the sign: how many across and up, and where the first one is. */
const TILES = { across: 6, up: 2, step: 0.36, size: 0.315, x: -0.9, y: 3.77, z: 0.358 };

const common = /* glsl */ `
#include <common>
uniform float time, near, inked;
uniform vec3 lights[4];
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
vec3 light(float i) {
  float k = mod(i, 4.0);
  return k < 0.5 ? lights[0] : k < 1.5 ? lights[1] : k < 2.5 ? lights[2] : lights[3];
}`;

/** A whole stage that isn't there: every point of the opening asks what is seen through it from here. */
const door = {
  vertex: /* glsl */ `
uniform vec3 eye;
varying vec3 vFrom, vWay;
void main() {
  vFrom = position;
  vWay = position - eye;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragment: /* glsl */ `
${common}
varying vec3 vFrom, vWay;
const vec3 ROOM = vec3(3.6, 5.2, 9.0);
/** How near a ray passes to a line, both without an end. */
float between(vec3 a, vec3 u, vec3 b, vec3 v) {
  vec3 n = cross(u, v);
  return abs(dot(b - a, n)) / max(length(n), 1e-3);
}
void main() {
  vec3 way = normalize(vWay);
  // The walls, the floor and the far end: the first one that is met.
  float tx = ((way.x > 0.0 ? ROOM.x : -ROOM.x) - vFrom.x) / way.x;
  float ty = ((way.y > 0.0 ? ROOM.y : FLOOR) - vFrom.y) / way.y;
  float tz = (-ROOM.z - vFrom.z) / way.z;
  float t = min(min(abs(tx), abs(ty)), abs(tz));
  vec3 at = vFrom + way * t;
  bool ground = t == abs(ty) && way.y < 0.0;
  bool end = t == abs(tz);
  vec3 c = vec3(0.0);
  float ink = 0.0;
  if (ground) {
    // A floor of tiles that light up one after the other, like the areas that are filled there.
    vec2 p = at.xz / 0.72;
    vec2 cell = floor(p);
    vec2 in_ = abs(fract(p) - 0.5);
    float px = max(fwidth(p.x), fwidth(p.y));
    float tile = smoothstep(0.47 + px, 0.47 - px, max(in_.x, in_.y));
    float wave = sin(cell.x * 1.7 + cell.y * 0.9 - time * 1.5) + sin(cell.y * 1.3 + time * 0.8);
    float on = smoothstep(0.1, 0.9, wave + 0.5 * hash(cell));
    float k = floor(hash(cell + 3.0) * 4.0);
    c = mix(vec3(0.02, 0.02, 0.035), light(k) * (0.55 + 0.3 * near), on * 0.85 + 0.05) * tile;
    ink = 1.0 - tile + tile * on * step(0.5, fract((at.x + at.z) * 5.0)) * 0.7;
  } else if (end) {
    // The far end: a wall of small lights, and a round glow in the middle of it.
    vec2 p = vec2(at.x, at.y - 2.3);
    float r = length(p);
    vec2 dots = abs(fract(at.xy * 3.2) - 0.5);
    float dot_ = smoothstep(0.34, 0.2, length(dots));
    float rings = 0.5 + 0.5 * sin(r * 4.0 - time * 2.4);
    vec3 glow = mix(lights[0], lights[3], 0.5 + 0.5 * sin(time * 0.5));
    c = glow * (0.18 + 0.5 * exp(-r * r * 0.5)) + light(floor(r * 1.4 - time * 0.4)) * dot_ * rings * 0.75;
    ink = dot_ * rings;
  } else {
    c = vec3(0.012, 0.012, 0.022);
    ink = step(0.72, fract(at.z * 2.2)) * 0.8;
  }
  // Four beams from the ceiling, and the dust that they light.
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    vec3 from = vec3(-2.1 + f * 1.4, 5.0, -3.4 - mod(f, 2.0) * 1.8);
    vec3 to = vec3(-1.5 + f + 1.5 * sin(time * 0.55 + f * 1.9), 0.2, -3.2 + 1.2 * cos(time * 0.43 + f));
    float far = between(vFrom, way, from, normalize(to - from));
    float wide = 0.16 + 0.10 * clamp((5.0 - (vFrom.y + way.y * 5.0)) * 0.4, 0.0, 2.0);
    float beam = exp(-far * far / (wide * wide));
    c += light(f) * beam * 0.62;
    ink = max(ink, 0.0);
  }
  // A microphone waits in the middle: a thin dark line against all of it.
  float tm = (-2.2 - vFrom.z) / way.z;
  vec3 m = vFrom + way * tm;
  float stand = smoothstep(0.022, 0.012, abs(m.x - 0.18)) * step(m.y, 1.62) * step(FLOOR, m.y);
  stand = max(stand, smoothstep(0.075, 0.06, length((m.xy - vec2(0.18, 1.66)) * vec2(1.0, 0.8))));
  stand = max(stand, smoothstep(0.02, 0.0, abs(m.y - FLOOR - 0.03)) * step(abs(m.x - 0.18), 0.2));
  c *= 1.0 - stand * 0.94;
  if (inked > 0.5) {
    ink = max(ink * 0.9, stand);
    c = vec3(1.0 - ink * 0.92);
    gl_FragColor = vec4(c, 1.0);
    return;
  }
  // Haze, and more light when someone comes close.
  c += mix(lights[3], lights[0], vFrom.y / 3.4) * 0.07;
  c *= 1.0 + near * 0.55;
  c = c / (1.0 + max(max(c.r, c.g), c.b) * 0.18);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`.replaceAll("FLOOR", DOOR.low.toFixed(2)),
};
const sign = {
  vertex: /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragment: /* glsl */ `
${common}
varying vec2 vAt;
void main() {
  vec2 p = vAt * vec2(6.0, 2.0);
  vec2 cell = floor(p);
  vec2 in_ = abs(fract(p) - 0.5) * 0.36;
  float px = fwidth(p.x) * 0.36;
  float tile = smoothstep(px, -px, max(in_.x, in_.y) - 0.1575);
  // Row after row fills up, stays whole for a moment, and starts again.
  float order = cell.x + (cell.y < 0.5 ? 0.0 : 6.0);
  float step_ = mod(time * 1.6, 17.0);
  float on = step(order, step_) * (step_ > 12.0 ? 0.75 + 0.25 * cos(time * 9.0) : 1.0);
  vec3 c = cell.y < 0.5 ? lights[0] : lights[1];
  float lit = tile * on;
  if (inked > 0.5) {
    gl_FragColor = vec4(vec3(0.07), lit * 0.92);
    return;
  }
  vec3 core = mix(c, vec3(1.0), 0.35 * smoothstep(0.16, 0.0, max(in_.x, in_.y)));
  gl_FragColor = vec4(core, lit);
  #include <colorspace_fragment>
}`,
};

export class Gate {
  readonly group = new Group();
  #model: Mesh<BufferGeometry, MeshBasicMaterial>;
  #shadow: Mesh<PlaneGeometry, MeshBasicMaterial>;
  #beams: Mesh<BufferGeometry, ShaderMaterial>[] = [];
  #u: {
    time: { value: number };
    near: { value: number };
    inked: { value: number };
    lights: { value: Color[] };
    eye: { value: Vector3 };
  };
  #near = 0;

  /** `shadow` is the piece of ground that the map of its shadow covers, around the gate. */
  constructor(blob: Blob3D, paint: GatePaint) {
    const lights = paint.lights.map((c) => new Color(c));
    this.#u = {
      time: { value: 0 },
      near: { value: 0 },
      inked: { value: paint.inked ? 1 : 0 },
      lights: { value: lights },
      eye: { value: new Vector3() },
    };
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(blob.gateP as Int16Array, 4));
    g.setAttribute("uv", new BufferAttribute(blob.gateU as Uint16Array, 2, true));
    g.setIndex(new BufferAttribute(blob.gateI as Uint16Array, 1));
    this.#model = new Mesh(g, new MeshBasicMaterial());
    const { scale, move } = blob.gate as { scale: number; move: [number, number, number] };
    this.#model.scale.setScalar(scale);
    this.#model.position.set(...move);

    const { wide, low, high, back } = DOOR;
    const opening = new PlaneGeometry(wide, high - low);
    opening.translate(0, (low + high) / 2, back);
    const beyond = new Mesh(
      opening,
      new ShaderMaterial({ uniforms: this.#u, vertexShader: door.vertex, fragmentShader: door.fragment }),
    );
    const { across, up, step, x, y, z } = TILES;
    const board = new PlaneGeometry(across * step, up * step);
    board.translate(x + ((across - 1) * step) / 2, y + ((up - 1) * step) / 2, z);
    const tiles = new Mesh(
      board,
      new ShaderMaterial({
        uniforms: this.#u,
        vertexShader: sign.vertex,
        fragmentShader: sign.fragment,
        transparent: true,
        depthWrite: false,
      }),
    );
    // From 6 metres left to 6 metres right, and from the edge of the pavement to the back (FLOOR in gate.py).
    this.#shadow = new Mesh(
      new PlaneGeometry(12, 12),
      new MeshBasicMaterial({
        color: paint.inked ? 0x111111 : 0x140e1c,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        opacity: paint.inked ? 0.35 : 1,
      }),
    );
    this.#shadow.rotation.x = -Math.PI / 2;
    this.#shadow.position.set(0, 0.004, -2.6);
    this.#shadow.renderOrder = 0.4;
    this.group.add(this.#model, beyond, tiles, this.#shadow);
    if (paint.inked) return;
    for (const { x, y, z, turn, light } of LAMPS) {
      const reach = 2.7;
      const cone = new ConeGeometry(0.62, reach, 28, 1, true);
      cone.translate(0, -reach / 2, 0);
      const m = new Mesh(
        cone,
        new ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          blending: AdditiveBlending,
          uniforms: { color: { value: lights[light] }, much: { value: 0 }, reach: { value: reach } },
          vertexShader: /* glsl */ `
uniform float reach;
varying float vDown;
varying vec3 vNormal_, vTo;
void main() {
  vDown = -position.y / reach;
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vNormal_ = normalMatrix * normal;
  vTo = -at.xyz;
  gl_Position = projectionMatrix * at;
}`,
          fragmentShader: /* glsl */ `
uniform vec3 color;
uniform float much;
varying float vDown;
varying vec3 vNormal_, vTo;
void main() {
  // Soft at the sides, and gone before the end.
  float side = pow(abs(dot(normalize(vNormal_), normalize(vTo))), 2.2);
  float a = side * pow(1.0 - vDown, 1.6) * smoothstep(0.0, 0.05, vDown) * much;
  gl_FragColor = vec4(color, a);
  #include <colorspace_fragment>
}`,
        }),
      );
      m.position.set(x, y, z);
      m.userData.turn = turn;
      // Over whoever stands behind it, and under the light of an answer.
      m.renderOrder = 18;
      this.#beams.push(m);
      this.group.add(m);
    }
  }
  dress(map: Texture, shadow: Texture) {
    const { material } = this.#model;
    if (!material.map) material.needsUpdate = true;
    material.map = map;
    const s = this.#shadow.material;
    if (!s.alphaMap) s.needsUpdate = true;
    s.alphaMap = shadow;
  }
  /** `close` is whether someone stands in front of it. */
  step(dt: number, close: boolean, eye: Vector3, calm: boolean) {
    this.#near += ((close ? 1 : 0) - this.#near) * (calm ? 1 : 1 - Math.exp(-dt * 5));
    const u = this.#u;
    if (!calm) u.time.value += dt * (1 + this.#near * 0.6);
    else u.time.value = 7.2;
    u.near.value = this.#near;
    u.eye.value.copy(eye).sub(this.group.position);
    this.#beams.forEach((m, i) => {
      const sway = calm ? 0 : Math.sin(u.time.value * 0.7 + i * 1.7) * 0.1;
      m.rotation.set(
        -0.62 + (calm ? 0 : Math.sin(u.time.value * 0.5 + i) * 0.06),
        0,
        (m.userData.turn as number) * 1.4 + sway,
      );
      (m.material.uniforms.much as { value: number }).value = 0.2 + this.#near * 0.22;
    });
  }
}
