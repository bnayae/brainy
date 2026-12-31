import * as T from "three";
import type { PlaceScene } from "../town/scene";
import type { Cast } from "./site";

const WIDE = 1.5;
const DEEP = 1.0;
/** The colour of what was cast, from red copper to pale bronze with much tin. */
const tones: Record<Cast, [number, number, number]> = {
  soft: [1.08, 0.74, 0.62],
  good: [1.06, 1, 0.92],
  brittle: [0.98, 1.06, 1.18],
};

/** The plate that comes out of the mould. It can glow, ring under the hammer, bend, or crack. */
export class Plate {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #u: Record<"tone" | "bend" | "crack" | "ring" | "hot", T.IUniform>;

  /** `tex` is the painting of the giant: his armour lends it its look. */
  constructor(scene: PlaceScene, tex: T.Texture | undefined) {
    const g = new T.PlaneGeometry(WIDE, DEEP, 24, 14).rotateX(-Math.PI / 2);
    const [at, uv] = [g.getAttribute("position"), g.getAttribute("uv")];
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [at.getX(i) / (WIDE / 2), at.getZ(i) / (DEEP / 2)];
      // Round corners, and a back like the shell of a tortoise.
      const k = 1 - 0.1 * x * x * z * z;
      at.setXYZ(
        i,
        (x * k * WIDE) / 2,
        0.1 * (1 - x * x) * (1 - z * z * 0.7) + 0.05 * Math.max(0, 1 - Math.abs(z) * 5) * (1 - x * x) + 0.03,
        (z * k * DEEP) / 2,
      );
      uv.setXY(i, 0.118 + 0.036 * uv.getX(i), 0.33 + 0.05 * uv.getY(i));
    }
    g.setAttribute("shade", new T.Float32BufferAttribute(new Float32Array(at.count).fill(1), 1));
    const m = scene.painted(tex, { tint: "tone" });
    this.#u = {
      tone: { value: new T.Vector3(1, 1, 1) },
      bend: { value: 0 },
      crack: { value: 0 },
      ring: { value: 0 },
      hot: { value: 0 },
    };
    Object.assign(m.uniforms, this.#u);
    m.vertexShader = m.vertexShader
      .replace(
        "void main(){",
        `uniform float bend,crack,ring;varying vec2 at;vec3 shape(vec3 p){at=p.xz;p.y+=bend*(.62*p.x*p.x-.03);p.x*=1.-bend*.1;p.y=max(p.y,.012);
 float z=.05*sin(p.z*17.)+.03*sin(p.z*41.);p.x+=crack*.09*sign(p.x-z);p.y+=crack*.05*abs(p.x);p.y+=ring*.03*sin(p.x*7.)*cos(p.z*8.);return p;}void main(){`,
      )
      .replace("vec4(position,1.)", "vec4(shape(position),1.)");
    m.fragmentShader = m.fragmentShader
      .replace("void main(){", "uniform vec3 tone;uniform float crack,hot;varying vec2 at;void main(){")
      .replace(
        /}$/,
        `float z=abs(at.x-.05*sin(at.y*17.)-.03*sin(at.y*41.));if(z<crack*.035)discard;gl_FragColor.rgb*=1.-.6*crack*smoothstep(.07,.03,z);
 vec2 e=vec2(${WIDE / 2},${DEEP / 2})-abs(at);float rim=min(e.x,e.y);
 // A raised rim, and a rivet in each corner.
 gl_FragColor.rgb*=1.-.55*smoothstep(.018,.006,abs(rim-.105))-.6*smoothstep(.022,.0,rim);gl_FragColor.rgb*=1.+.35*smoothstep(.03,.0,abs(rim-.06));
 float r=length(e-.19);gl_FragColor.rgb*=1.-.6*smoothstep(.052,.044,r)+.95*smoothstep(.04,.032,r);gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(.95,.34,.06),vec3(1.,.8,.4),hot),hot*.9);}`,
      );
    this.mesh = new T.Mesh(g, m);
    this.mesh.visible = false;
  }
  /** A new one, still glowing. */
  fresh(cast: Cast) {
    const { tone, bend, crack, ring, hot } = this.#u;
    (tone.value as T.Vector3).set(...tones[cast]);
    bend.value = crack.value = ring.value = 0;
    hot.value = 1;
  }
  set(what: "bend" | "crack" | "ring" | "hot", much: number) {
    this.#u[what].value = much;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
