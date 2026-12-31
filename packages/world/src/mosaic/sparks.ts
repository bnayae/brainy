import {
  BoxGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  ShaderMaterial,
  Vector3,
} from "three";
import { plain } from "./stones";

const MANY = 96;
const LIFE = 0.9;
/** Small pieces of light where it falls on the stones: they jump, and what has no room there goes out in another colour. */
export class Sparks {
  readonly mesh: InstancedMesh<BoxGeometry, ShaderMaterial>;
  readonly #born = new Float32Array(MANY * 2).fill(-9);
  #next = 0;
  #time = 0;
  constructor(light: string, spill: string, inked: boolean) {
    const shape = new BoxGeometry(0.1, 0.05, 0.1);
    shape.setAttribute("born", new InstancedBufferAttribute(this.#born, 2));
    this.mesh = new InstancedMesh(
      shape,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          time: { value: 0 },
          light: { value: new Vector3(...plain(inked ? "#111111" : light)) },
          spill: { value: new Vector3(...plain(spill)) },
        },
        vertexShader: /* glsl */ `
attribute vec2 born;
uniform float time;
varying float vAge, vOut;
void main() {
  vAge = (time - born.x) / ${LIFE.toFixed(1)};
  vOut = born.y;
  vec4 at = instanceMatrix * vec4(position * (vAge < 0.0 || vAge > 1.0 ? 0.0 : 1.4 - vAge), 1.0);
  at.y += vAge * (1.0 - vAge) * mix(1.7, 0.9, born.y);
  gl_Position = projectionMatrix * modelViewMatrix * at;
}`,
        fragmentShader: /* glsl */ `
uniform vec3 light, spill;
varying float vAge, vOut;
void main() { gl_FragColor = vec4(mix(mix(light, vec3(1.0), 0.35), spill, vOut), 1.0 - vAge * vAge); }`,
      }),
      MANY,
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.#inked = inked;
  }
  readonly #inked: boolean;
  colour(light: string) {
    if (!this.#inked) this.mesh.material.uniforms.light?.value.set(...plain(light));
  }
  at(x: number, y: number, z: number, inside: boolean) {
    const i = this.#next;
    this.#next = (i + 1) % MANY;
    this.#born.set([this.#time, inside ? 0 : 1], i * 2);
    this.mesh.setMatrixAt(i, new Matrix4().makeRotationY(i * 1.7).setPosition(x, y, z));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.geometry.getAttribute("born").needsUpdate = true;
  }
  step(dt: number) {
    this.#time += dt;
    (this.mesh.material.uniforms.time as { value: number }).value = this.#time;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
