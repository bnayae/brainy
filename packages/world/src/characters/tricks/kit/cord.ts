import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";
import { nth } from "../nth";

/** A line as in a comic: its colour, a light in the middle and a dark edge, so it is seen in the sun and at night. */
export class Cord {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  constructor(inked: boolean, color: string) {
    const g = new BufferGeometry();
    for (const n of ["position", "way", "k"]) {
      const a = new BufferAttribute(new Float32Array(64 * 6), 3);
      a.setUsage(DynamicDrawUsage);
      g.setAttribute(n, a);
    }
    g.setIndex(Array.from({ length: 63 }, (_, i) => [0, 1, 2, 1, 3, 2].map((c) => i * 2 + c)).flat());
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        uniforms: {
          color: { value: new Color(color) },
          wide: { value: 0.02 },
          much: { value: 1 },
          tall: { value: 700 },
          inked: { value: inked ? 1 : 0 },
        },
        vertexShader: `attribute vec3 way,k;uniform float wide,tall;varying vec2 vK;void main(){vK=vec2(k.x,k.z);vec3 at=(modelMatrix*vec4(position,1.)).xyz;vec3 s=normalize(cross(mat3(modelMatrix)*way,cameraPosition-at)+vec3(1e-6));float px=2.*-(viewMatrix*vec4(at,1.)).z/(projectionMatrix[1][1]*tall);gl_Position=projectionMatrix*viewMatrix*vec4(at+s*k.x*max(wide*2.4,px*3.2)*(.4+.6*k.z),1.);}`,
        fragmentShader: `uniform vec3 color;uniform float much,inked;varying vec2 vK;void main(){float d=abs(vK.x),p=fwidth(vK.x);float a=smoothstep(1.,1.-p*1.4,d),b=smoothstep(.72,.72-p,d),c=smoothstep(.3,.3-p,d);
vec3 col=inked>.5?mix(vec3(.04),vec3(1.),b):mix(color*color*.16+vec3(.02,.01,.04),mix(color,vec3(1.),c*.85),b);float al=a*much*min(1.,vK.y*3.);if(al<.02)discard;gl_FragColor=vec4(col,al);
#include <colorspace_fragment>
}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 21;
    this.mesh.visible = false;
  }
  put(pts: readonly Vector3[], wide: number, much: number, fade: (s: number) => number) {
    const n = Math.min(64, pts.length);
    this.mesh.visible = n > 1 && much > 0.01;
    if (!this.mesh.visible) return;
    const u = this.mesh.material.uniforms;
    (u.wide as { value: number }).value = wide;
    (u.much as { value: number }).value = much;
    (u.tall as { value: number }).value = globalThis.innerHeight ?? 800;
    const g = this.mesh.geometry,
      [p, w, k] = ["position", "way", "k"].map((x) => g.getAttribute(x) as BufferAttribute) as [
        BufferAttribute,
        BufferAttribute,
        BufferAttribute,
      ];
    for (let i = 0; i < n; i++) {
      const at = nth(pts, i);
      W.subVectors(nth(pts, Math.min(n - 1, i + 1)), nth(pts, Math.max(0, i - 1))).normalize();
      if (i === 0 && at.distanceToSquared(nth(pts, n - 1)) < 1e-6)
        W.subVectors(nth(pts, 1), nth(pts, n - 2)).normalize();
      if (i === n - 1 && at.distanceToSquared(nth(pts, 0)) < 1e-6)
        W.subVectors(nth(pts, 1), nth(pts, n - 2)).normalize();
      for (const s of [0, 1]) {
        p.setXYZ(i * 2 + s, at.x, at.y, at.z);
        w.setXYZ(i * 2 + s, W.x, W.y, W.z);
        k.setXYZ(i * 2 + s, s * 2 - 1, 1, fade(i / (n - 1)));
      }
    }
    g.setDrawRange(0, (n - 1) * 6);
    for (const a of [p, w, k]) a.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const W = new Vector3();
