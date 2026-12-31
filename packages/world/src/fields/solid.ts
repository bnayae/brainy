import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
} from "three";

type At = readonly [x: number, y: number, z: number];

/** Things that are built of boxes and pipes, and painted like the drawing: three tones, and a line of ink around. */
export class Solid {
  #all: BufferGeometry[] = [];
  #paint: string[] = [];
  #add(g: BufferGeometry, color: string) {
    const flat = g.index ? g.toNonIndexed() : g;
    this.#all.push(flat);
    this.#paint.push(color);
    return this;
  }
  box(color: string, at: At, size: At, turn: At = [0, 0, 0]) {
    const g = new BoxGeometry(...size).rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]);
    return this.#add(g.translate(...at), color);
  }
  /** A pipe from one point to another. */
  pipe(color: string, from: At, to: At, r: number, r2 = r, sides = 16) {
    const [a, b] = [new Vector3(...from), new Vector3(...to)];
    const way = b.clone().sub(a);
    const g = new CylinderGeometry(r2, r, way.length(), sides);
    g.applyQuaternion(quaternion(way.normalize()));
    const mid = a.add(b).multiplyScalar(0.5);
    return this.#add(g.translate(mid.x, mid.y, mid.z), color);
  }
  /** A wheel that lies flat, or stands when it is turned. */
  ring(color: string, at: At, r: number, thick: number, turn = Math.PI / 2) {
    return this.#add(new TorusGeometry(r, thick, 8, 24).rotateX(turn).translate(...at), color);
  }
  done(ink: string, inked: boolean, line = 0.02): Group {
    const count = this.#all.reduce((n, g) => n + g.getAttribute("position").count, 0);
    const [xyz, normal, paint] = [0, 1, 2].map(() => new Float32Array(count * 3)) as [
      Float32Array,
      Float32Array,
      Float32Array,
    ];
    let n = 0;
    this.#all.forEach((g, i) => {
      const at = g.getAttribute("position");
      xyz.set(at.array, n * 3);
      normal.set(g.getAttribute("normal").array, n * 3);
      const c = new Color(this.#paint[i]);
      for (let k = 0; k < at.count; k++) paint.set([c.r, c.g, c.b], (n + k) * 3);
      n += at.count;
      g.dispose();
    });
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(xyz, 3));
    g.setAttribute("normal", new BufferAttribute(normal, 3));
    g.setAttribute("paint", new BufferAttribute(paint, 3));
    const all = new Group();
    all.add(
      new Mesh(g, new ShaderMaterial({ uniforms: { inked: { value: inked ? 1 : 0 } }, ...tones })),
      new Mesh(
        g,
        new ShaderMaterial({
          side: BackSide,
          uniforms: { ink: { value: new Color(ink) }, wide: { value: line } },
          vertexShader: /* glsl */ `
uniform float wide;
void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * wide, 1.0); }`,
          fragmentShader: /* glsl */ `
#include <common>
uniform vec3 ink;
void main() { gl_FragColor = sRGBTransferOETF(vec4(ink, 1.0)); }`,
        }),
      ),
    );
    return all;
  }
}
const tones = {
  vertexShader: /* glsl */ `
attribute vec3 paint;
varying vec3 vPaint, vNormal, vAt;
void main() {
  vPaint = paint;
  vNormal = mat3(modelMatrix) * normal;
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
  fragmentShader: /* glsl */ `
#include <common>
uniform float inked;
varying vec3 vPaint, vNormal, vAt;
void main() {
  float lit = dot(normalize(vNormal), normalize(vec3(-0.45, 0.8, 0.4)));
  float a = smoothstep(0.02, 0.10, lit), b = smoothstep(0.66, 0.74, lit);
  vec3 c = vPaint;
  if (inked > 0.5) {
    float slant = fract((vAt.x + vAt.y + vAt.z) * 9.0);
    c *= 1.0 - (1.0 - a) * step(slant, 0.42) * 0.85;
  } else c *= mix(vec3(0.50, 0.47, 0.60), vec3(1.0), a * 0.72 + b * 0.28) + vec3(0.10, 0.08, 0.02) * b;
  gl_FragColor = sRGBTransferOETF(vec4(clamp(c, 0.0, 1.0), 1.0));
}`,
};
const quaternion = (way: Vector3) => {
  const m = new Mesh();
  m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), way);
  return m.quaternion;
};
export function disposeOf(g: Group) {
  g.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    (o.material as ShaderMaterial).dispose();
  });
}
