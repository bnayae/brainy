import * as T from "three";
import type { PlaceScene } from "../town/scene";
import { BLOWS, type Cast } from "./site";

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
  readonly #u: Record<"tone" | "bend" | "crack" | "ring" | "hot" | "flat_" | "dents", T.IUniform>;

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
      // Where the hammer struck, and how fresh that is: 1 when it lands, and down to a half when it has cooled.
      flat_: { value: 0 },
      dents: { value: BLOWS.map(([x, z]) => new T.Vector3(x, z, 0)) },
    };
    Object.assign(m.uniforms, this.#u);
    m.vertexShader = m.vertexShader
      .replace(
        "void main(){",
        `uniform float bend,crack,ring,flat_;uniform vec3 dents[${BLOWS.length}];varying vec2 at;vec3 shape(vec3 p){at=p.xz;
 for(int i=0;i<${BLOWS.length};i++){vec2 d=at-dents[i].xy;p.y-=min(1.,dents[i].z*2.)*(.05*exp(-dot(d,d)*70.)-.012*exp(-pow(length(d)-.17,2.)*300.));}p.y=max(p.y*(1.-.4*flat_),.02);p.xz*=1.+.08*flat_;p.y+=bend*(.62*p.x*p.x-.03);p.x*=1.-bend*.1;p.y=max(p.y,.012);
 float z=.05*sin(p.z*17.)+.03*sin(p.z*41.);p.x+=crack*.09*sign(p.x-z);p.y+=crack*.05*abs(p.x);p.y+=ring*.03*sin(p.x*7.)*cos(p.z*8.);return p;}void main(){`,
      )
      .replace("vec4(position,1.)", "vec4(shape(position),1.)");
    m.fragmentShader = m.fragmentShader
      .replace(
        "void main(){",
        `uniform vec3 tone,dents[${BLOWS.length}];uniform float crack,hot;varying vec2 at;void main(){`,
      )
      .replace(
        /}$/,
        `float z=abs(at.x-.05*sin(at.y*17.)-.03*sin(at.y*41.));if(z<crack*.035)discard;gl_FragColor.rgb*=1.-.6*crack*smoothstep(.07,.03,z);
 vec2 e=vec2(${WIDE / 2},${DEEP / 2})-abs(at);float rim=min(e.x,e.y);
 // A raised rim, and a rivet in each corner.
 gl_FragColor.rgb*=1.-.55*smoothstep(.018,.006,abs(rim-.105))-.6*smoothstep(.022,.0,rim);gl_FragColor.rgb*=1.+.35*smoothstep(.03,.0,abs(rim-.06));
 float r=length(e-.19);gl_FragColor.rgb*=1.-.6*smoothstep(.052,.044,r)+.95*smoothstep(.04,.032,r);float l=dot(gl_FragColor.rgb,vec3(.3,.59,.11));gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(1.,.3,.05),vec3(1.,.8,.4),hot)*mix(.24+1.15*l,1.,hot*hot),min(1.,hot*1.5));
 // The mark of a blow: eight sides, like the hammer, bright and hot where it is new.
 for(int i=0;i<${BLOWS.length};i++){vec3 d=dents[i];vec2 e=abs(at-d.xy);float r=max(max(e.x,e.y),(e.x+e.y)*.7071)-.105,on=min(1.,d.z*2.),new=max(0.,d.z*2.-1.);
 gl_FragColor.rgb*=1.-on*.5*smoothstep(.014,.002,abs(r));gl_FragColor.rgb*=1.+on*.3*smoothstep(.0,-.03,r)*(.6+.8*smoothstep(-.1,.1,at.x-d.x-at.y+d.y));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.86,.5),new*smoothstep(.09,-.05,r));}}`,
      );
    this.mesh = new T.Mesh(g, m);
    this.mesh.visible = false;
  }
  /** A new one, still glowing. */
  fresh(cast: Cast) {
    const { tone, bend, crack, ring, hot, flat_, dents } = this.#u;
    (tone.value as T.Vector3).set(...tones[cast]);
    bend.value = crack.value = ring.value = flat_.value = 0;
    for (const d of dents.value as T.Vector3[]) d.z = 0;
    hot.value = 1;
  }
  /** The mark of blow number `n`: `much` is 1 when it lands, and 0.5 once it has cooled. */
  dent(n: number, much: number) {
    const d = (this.#u.dents.value as T.Vector3[])[n];
    if (d) d.z = much;
  }
  set(what: "bend" | "crack" | "ring" | "hot" | "flat_", much: number) {
    this.#u[what].value = much;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
