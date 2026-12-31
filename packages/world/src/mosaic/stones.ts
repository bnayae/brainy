import {
  Color,
  type IUniform,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  type ShaderMaterial,
  type Texture,
} from "three";
import { DEEP, type Part, parts, WIDE } from "./state";

const N = parts.length + 1;
/** What the place does with a colour. Paper needs none of it. */
const PAINTED = "mist(sunny(lamps(grade(t.rgb,vS),vP,n),vP,n),vP)";
/**
 * The floor of the mosaic. One picture holds its colours, and another one says of every stone which part it belongs to,
 * when its turn comes, and how light it is. So each stone changes as a whole.
 */
export class Stones {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  /** How much of every part has its colour, from 0 to 1. The first one is the night around it. */
  readonly #lit: number[] = Array(N).fill(0);
  readonly #to: number[] = Array(N).fill(0);
  readonly #late: number[] = Array(N).fill(0);
  readonly parts = parts;
  readonly u: Record<"gone" | "dim" | "time", IUniform<number>> & { ask: IUniform<number[]> };

  /** `painted` is a material of the place around it, so that the same light and the same shadows fall on it. */
  constructor(painted: ShaderMaterial, colours: Texture, order: Texture, inked: boolean) {
    order.minFilter = order.magFilter = NearestFilter;
    order.generateMipmaps = false;
    this.u = {
      gone: { value: 0 },
      dim: { value: 0 },
      time: { value: 0 },
      ask: { value: Array(N).fill(0) },
    };
    Object.assign(painted.uniforms, {
      map: { value: colours },
      order: { value: order },
      lit: { value: this.#lit },
      ...this.u,
    });
    painted.fragmentShader = painted.fragmentShader
      .replace(
        "void main(){",
        /* glsl */ `
uniform sampler2D order;
uniform float lit[${N}], ask[${N}], gone, dim, time;
int partOf(float r) { return int(r / 8.0 + 0.5); }
int partAt(vec2 u) { return partOf(floor(texture2D(order, u).r * 255.0 + 0.5)); }
vec3 stones(vec2 u, vec3 c) {
  vec3 o = floor(texture2D(order, u).rgb * 255.0 + 0.5);
  int part = partOf(o.r);
  float turn = o.g / 250.0, tone = o.b / 255.0;
  float there = 1.0, wants = 0.0;
  for (int i = 1; i < ${N}; i++) if (i == part) { there = lit[i]; wants = ask[i]; }
  // Just now, so it still glows.
  float k = smoothstep(-0.02, 0.02, there * 1.04 - 0.02 - turn);
  float fresh = part > 0 ? smoothstep(0.16, 0.0, abs(there * 1.04 - 0.02 - turn)) * step(0.001, there) * step(there, 0.999) : 0.0;
  ${
    inked
      ? /* glsl */ `
  // Ink on paper: the night is only hinted at, a bare part is white, and one with its colour is shaded with a pencil.
  float ink = 1.0 - c.r, thick = smoothstep(0.62, 0.9, ink);
  float line = 0.5 + 0.5 * sin((u.x * 37.0 + u.y * 21.0) * 9.0);
  float pencil = k * (1.0 - fresh * 0.5) * mix(0.10, 0.62, smoothstep(0.85, 0.15, tone)) * mix(0.55, 1.0, line);
  float all = part > 0 ? max(ink * mix(0.30, 0.55, k), pencil * (1.0 - gone)) : ink * 0.30;
  c = vec3(1.0 - max(all, thick));
  c = mix(c, vec3(1.0), dim * 0.6);`
      : /* glsl */ `
  if (part > 0) {
    // Bare stone, a little violet in the shade, and still with its joints.
    float l = dot(c, vec3(0.30, 0.59, 0.11)) / max(tone, 0.12);
    vec3 bare = mix(vec3(0.40, 0.385, 0.50), vec3(0.56, 0.535, 0.63), tone) * mix(0.35, 1.0, clamp(l, 0.0, 1.15));
    bare *= 1.0 + wants * (0.10 + 0.06 * sin(time * 2.4));
    c = mix(bare, c, k);
    c += vec3(1.0, 0.74, 0.34) * fresh * 0.65;
    c = mix(c, bare * vec3(0.34, 0.30, 0.50), gone);
  }
  if (gone > 0.0) {
    // Where the fox was its lines still glow.
    vec2 d = vec2(0.0016, 0.0028);
    bool side = partAt(u + d * vec2(1.0, 0.0)) != partAt(u - d * vec2(1.0, 0.0)) || partAt(u + d * vec2(0.0, 1.0)) != partAt(u - d * vec2(0.0, 1.0));
    if (side) c = mix(c, vec3(1.0, 0.80, 0.46), gone * 0.8);
  }
  c *= 1.0 - dim * 0.62;`
  }
  return c;
}
void main(){`,
      )
      .replace("vec4 t=texture2D(map,vU);", "vec4 t=texture2D(map,vU);t.rgb=stones(vU,t.rgb);")
      .replace(PAINTED, inked ? "t.rgb" : PAINTED);
    const shape = new PlaneGeometry(WIDE, DEEP).rotateX(-Math.PI / 2);
    const shade = shape.getAttribute("position").clone();
    for (let i = 0; i < shade.count; i++) shade.setXYZ(i, 1, 1, 1);
    shape.setAttribute("shade", shade);
    this.mesh = new Mesh(shape, painted);
  }
  /** How much of a part will have its colour, after so many seconds. */
  set(part: Part, much: number, late = 0) {
    const i = parts.indexOf(part) + 1;
    if (this.#to[i] !== much) this.#late[i] = late;
    this.#to[i] = much;
  }
  ask(all: readonly Part[]) {
    parts.forEach((p, i) => {
      this.u.ask.value[i + 1] = all.includes(p) ? 1 : 0;
    });
  }
  /** Everything is as it will be, at once. */
  jump() {
    for (let i = 0; i < N; i++) this.#lit[i] = this.#to[i] as number;
  }
  step(dt: number, calm: boolean) {
    this.u.time.value += calm ? 0 : dt;
    if (calm) return this.jump();
    for (let i = 0; i < N; i++) {
      if ((this.#late[i] as number) > 0) {
        this.#late[i] = (this.#late[i] as number) - dt;
        continue;
      }
      const [now, to] = [this.#lit[i] as number, this.#to[i] as number];
      const most = dt * (to < now ? 1.6 : 1.1);
      this.#lit[i] = now + Math.min(most, Math.max(-most, to - now));
    }
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
/** A colour as it is written, for materials that give it to the screen as it is. */
export const plain = (hex: string) => {
  const c = new Color().set(hex).convertLinearToSRGB();
  return [c.r, c.g, c.b] as const;
};
