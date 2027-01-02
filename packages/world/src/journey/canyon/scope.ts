import * as T from "three";
import { type Air, Bird } from "../../birds/bird";
import { birds } from "../../birds/kinds";
import { placeAt } from "../../birds/soar";
import { type Crop, ease, GLIMPSE } from "../country";

const CONDOR = birds.condor.ride;
const SHAPE = GLIMPSE.high / GLIMPSE.wide;
/** How far what is behind the bird goes by while one follows it, in parts of the painting. */
const PASSES = { x: 0.15, y: 0.05 } as const;
/** Half of its open wings, in parts of how wide the picture is. */
const LARGE = 0.305;

const vertexShader =
  "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
// The part of the painting that one sees, with the dark round edge of a telescope, its round corners and its line of ink.
const fragmentShader = `uniform sampler2D map;uniform vec4 part;uniform float seen;varying vec2 v;
void main(){vec2 p=(v-.5)*vec2(1.,${SHAPE.toFixed(4)});vec2 q=abs(p)-vec2(.4925,${(SHAPE / 2 - 0.0075).toFixed(4)})+.046;
 float out_=length(max(q,0.))+min(max(q.x,q.y),0.)-.046,w=fwidth(out_);
 vec3 c=texture2D(map,part.xy+v*part.zw).rgb;
 float d=length(p)/${SHAPE.toFixed(4)};
 c=mix(c,vec3(.011,.0035,.009),.72*smoothstep(.56,.65,d)+.24*smoothstep(.65,.82,d));
 c=mix(c,vec3(.025,.01,.018),smoothstep(-w,w,out_+.0038));
 gl_FragColor=vec4(c,seen*(1.-smoothstep(-w,w,out_-.0038)));
 if(gl_FragColor.a<.004)discard;
 #include <colorspace_fragment>
}`;

/** The condor through the telescope: one follows it on its way round, and the canyon goes by behind it. */
export class Scope {
  readonly group = new T.Group();
  readonly #bird: Bird;
  readonly #sheet: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #u = {
    map: { value: null as T.Texture | null },
    part: { value: new T.Vector4(0, 0, 1, 1) },
    seen: { value: 0 },
  };
  #closer = 0;
  constructor(sun: T.Vector3, air: Air) {
    this.#bird = new Bird("condor", { sun, air, size: LARGE, order: 9.2, thick: 0.0034 });
    this.#sheet = new T.Mesh(
      new T.PlaneGeometry(1, SHAPE),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: this.#u,
        vertexShader,
        fragmentShader,
      }),
    );
    this.#sheet.renderOrder = 9;
    // It lies over all of the place, so nothing that is there may hide a wing.
    this.#sheet.onAfterRender = (gl) => gl.clearDepth();
    this.group.add(this.#sheet, this.#bird.group);
    this.group.visible = false;
  }
  step(dt: number, time: number, calm: boolean, on: boolean, far: T.Texture, crop: Crop) {
    const k = calm ? 1 : dt / 0.45;
    this.#closer += Math.max(-k, Math.min(k, (on ? 1 : 0) - this.#closer));
    const seen = ease(this.#closer);
    this.group.visible = seen > 0.01;
    if (!this.group.visible) return seen;
    const t = calm ? 3.2 : time;
    const [x, y, z] = placeAt(CONDOR, t);
    const im = far.image as { width: number; height: number };
    const high = (crop.of * im.width * SHAPE) / im.height;
    const from = crop.x + (x / CONDOR.wide) * PASSES.x;
    this.#u.map.value = far;
    this.#u.part.value.set(
      Math.min(1 - crop.of, Math.max(0, from)),
      Math.min(1 - high, 1 - crop.y - high + (y / CONDOR.wide) * PASSES.y),
      crop.of,
      high,
    );
    this.#u.seen.value = seen;
    this.#bird.step(t, true);
    this.#bird.seen = seen;
    // A hand never follows it quite so well that it stays in the middle, and near it is larger than far away.
    const size = 1 + (z / CONDOR.deep) * 0.13;
    this.#bird.group.scale.setScalar(size);
    this.#bird.group.position.set(
      calm ? 0 : 0.03 * Math.sin(time * 0.7) + 0.014 * Math.sin(time * 1.9),
      0.02 + (calm ? 0 : 0.014 * Math.sin(time * 0.9 + 1) + 0.008 * Math.sin(time * 2.3)),
      0.5,
    );
    return seen;
  }
  dispose() {
    this.#bird.dispose();
    this.#sheet.geometry.dispose();
    this.#sheet.material.dispose();
  }
}
