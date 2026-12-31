import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector3,
} from "three";
import type { FieldLook } from "./look";
import { disposeOf, Solid } from "./solid";

const DROPS = 900;
/** Seconds that a drop is in the air. */
const FLIES = 0.55;
/** The mouth of the pump. */
export const MOUTH = new Vector3(-0.5, 1.28, -7.2);

/** The water of the fields: a long trough behind them, a pump, and all the drops that fly. */
export class Water {
  readonly group = new Group();
  #solid: Group;
  #pool: Mesh<PlaneGeometry, ShaderMaterial>;
  #drops: Points<BufferGeometry, ShaderMaterial>;
  #next = 0;
  #time = 0;
  #spray = 0;
  #wheel = new Group();
  #turn = 0;

  constructor(look: FieldLook) {
    const { ink, inked, stone, pump, wheel } = look;
    const s = new Solid();
    // Four walls around the water.
    s.box(stone, [0, 0.14, -7.5], [15.6, 0.28, 0.12]).box(stone, [0, 0.14, -8.7], [15.6, 0.28, 0.12]);
    for (const x of [-7.74, 7.74]) s.box(stone, [x, 0.14, -8.1], [0.12, 0.28, 1.1]);
    s.pipe(pump, [-0.5, 0, -7.2], [-0.5, 1.02, -7.2], 0.17, 0.14);
    s.pipe(pump, [-0.5, 1.02, -7.2], [-0.5, 1.26, -7.2], 0.08);
    s.pipe(inked ? "#ffffff" : "#8b939c", [-0.5, 0.1, -6.9], [-0.5, 0.1, -0.9], 0.055, 0.055, 8);
    this.#solid = s.done(ink, inked, 0.016);
    const w = new Solid().ring(wheel, [0, 0, 0], 0.27, 0.035);
    for (const a of [0, Math.PI / 2]) w.box(wheel, [0, 0, 0], [0.52, 0.03, 0.04], [0, a, 0]);
    this.#wheel.add(w.done(ink, inked, 0.01));
    this.#wheel.position.set(-0.5, 1.1, -7.2);
    this.#pool = new Mesh(
      new PlaneGeometry(15.4, 1.1).rotateX(-Math.PI / 2),
      new ShaderMaterial({
        uniforms: {
          time: { value: 0 },
          inked: { value: inked ? 1 : 0 },
          color: { value: new Color(look.water).convertLinearToSRGB() },
        },
        vertexShader: /* glsl */ `
varying vec2 vAt;
void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
uniform float time, inked;
uniform vec3 color;
varying vec2 vAt;
void main() {
  float wave = sin(vAt.x * 2.1 + sin(vAt.y * 5.0 + time * 0.8) * 1.4 + time * 0.5) * 0.5 + sin(vAt.x * 0.9 - time * 0.3 + vAt.y * 9.0) * 0.5;
  float line = smoothstep(0.62, 0.80, wave);
  vec3 c = inked > 0.5 ? vec3(1.0 - line * 0.7) : mix(color * (0.86 + 0.14 * smoothstep(-0.5, 0.5, vAt.y)), vec3(0.93, 0.98, 1.0), line * 0.75);
  gl_FragColor = vec4(c, 1.0);
}`,
      }),
    );
    this.#pool.position.set(0, 0.2, -8.1);
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(DROPS * 3), 3));
    g.setAttribute("to", new BufferAttribute(new Float32Array(DROPS * 3), 3));
    g.setAttribute("when", new BufferAttribute(new Float32Array(DROPS * 3).fill(-99), 3));
    this.#drops = new Points(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { time: { value: 0 }, inked: { value: inked ? 1 : 0 }, tall: { value: 800 } },
        vertexShader: /* glsl */ `
attribute vec3 to, when;
uniform float time, tall;
varying float vOn;
void main() {
  float t = (time - when.x) / when.y;
  vOn = step(0.0, t) * step(t, 1.0);
  vec3 at = mix(position, to, t);
  at.y += when.z * 4.0 * t * (1.0 - t);
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  gl_PointSize = vOn * tall * 0.085 * projectionMatrix[1][1] / gl_Position.w;
}`,
        fragmentShader: /* glsl */ `
uniform float inked;
varying float vOn;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (vOn < 0.5 || r > 1.0) discard;
  float shine = smoothstep(0.55, 0.2, length(gl_PointCoord - vec2(0.36, 0.34)) * 2.0);
  vec3 c = mix(vec3(0.36, 0.72, 0.95), vec3(1.0), shine);
  if (inked > 0.5) c = vec3(smoothstep(0.80, 0.62, r));
  gl_FragColor = vec4(c, smoothstep(1.0, 0.8, r) * 0.95);
}`,
      }),
    );
    this.#drops.frustumCulled = false;
    this.#drops.renderOrder = 4;
    this.group.add(this.#solid, this.#wheel, this.#pool, this.#drops);
  }
  /** How many dots high the picture is. */
  set tall(dots: number) {
    (this.#drops.material.uniforms.tall as { value: number }).value = dots;
  }
  /** A splash from the pump to a place on the ground. */
  send(x: number, z: number, many = 16) {
    for (let i = 0; i < many; i++) {
      const [a, b] = [(Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8];
      const far = Math.hypot(x - MOUTH.x, z - MOUTH.z);
      this.#drop([x + a, 0.3, z + b], i * 0.012, FLIES + far * 0.012, 1.2 + far * 0.12 + Math.random() * 0.2);
    }
    this.#turn += 0.7;
  }
  /** The pump sprays to all sides for so many seconds. */
  spray(seconds: number) {
    this.#spray = seconds;
  }
  #drop(to: readonly [number, number, number], late: number, long: number, high: number) {
    const i = this.#next++ % DROPS;
    const { position, to: end, when } = this.#drops.geometry.attributes as Record<string, BufferAttribute>;
    position?.setXYZ(i, MOUTH.x, MOUTH.y, MOUTH.z);
    end?.setXYZ(i, ...to);
    when?.setXYZ(i, this.#time + late, long, high);
    for (const a of [position, end, when]) if (a) a.needsUpdate = true;
  }
  step(dt: number, calm: boolean) {
    this.#time += dt;
    if (this.#spray > 0 && !calm) {
      this.#spray -= dt;
      for (let i = 0; i < 9; i++) {
        const [a, r] = [Math.random() * Math.PI * 2, 1.2 + Math.random() * 3.4];
        this.#drop(
          [MOUTH.x + Math.cos(a) * r, 0.2, MOUTH.z + Math.sin(a) * r * 0.8],
          0,
          1.1 + Math.random() * 0.3,
          1.5 + Math.random() * 0.8,
        );
      }
      this.#turn += dt * 3;
    }
    this.#wheel.rotation.y += (this.#turn - this.#wheel.rotation.y) * (1 - Math.exp(-dt * 8));
    (this.#drops.material.uniforms.time as { value: number }).value = this.#time;
    (this.#pool.material.uniforms.time as { value: number }).value = calm ? 0 : this.#time;
  }
  dispose() {
    disposeOf(this.#solid);
    disposeOf(this.#wheel);
    for (const o of [this.#pool, this.#drops]) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }
}
