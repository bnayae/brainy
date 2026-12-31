import * as T from "three";
import type { Part } from "../town/data";

/**
 * The dark line around a thing that is held in the hands, like the line around whoever holds it: the thing once more, a
 * little bigger, and only its back is seen.
 */
export class Ink {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;

  constructor(part: Part | undefined, middle: readonly [number, number, number]) {
    const g = new T.BufferGeometry();
    // Its corners are one again, though its paint cut them apart.
    const ids = new Map<string, number>();
    const at: number[] = [];
    const of: number[] = [];
    const count = (part?.xyz.length ?? 0) / 3;
    for (let i = 0; i < count; i++) {
      const p = [0, 1, 2].map((k) => (part?.xyz[i * 3 + k] ?? 0) - (middle[k] ?? 0));
      const key = p.map((v) => Math.round(v * 2000)).join();
      let id = ids.get(key);
      if (id === undefined) {
        id = ids.size;
        ids.set(key, id);
        at.push(...p);
      }
      of.push(id);
    }
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setIndex(Array.from(part?.index ?? [], (i) => of[i] ?? 0));
    g.computeVertexNormals();
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: { ink: { value: new T.Color("#1d1420") } },
        vertexShader:
          "void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec2 n=(modelViewMatrix*vec4(normal,0.)).xy;v.xy+=n/max(length(n),1e-4)*.0045;v.z-=.003;gl_Position=projectionMatrix*v;}",
        fragmentShader:
          "uniform vec3 ink;void main(){gl_FragColor=vec4(ink,1.);\n#include <colorspace_fragment>\n}",
      }),
    );
    this.mesh.frustumCulled = false;
  }
  put(at: T.Vector3, turn: T.Quaternion, size: number) {
    this.mesh.position.copy(at);
    this.mesh.quaternion.copy(turn);
    this.mesh.scale.setScalar(size);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
