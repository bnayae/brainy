import * as T from "three";
import { R, SUN } from "../town/globe/ball";
import { type Country, loadEarth } from "../town/globe/earth";

/** A country in a colour of its own, so that one tells it from those beside it. */
export interface Tint {
  /** Its two letters, as in ISO 3166. */
  id: string;
  color: string;
}
const lands = new URL("../../assets/town/globe/lands.bin", import.meta.url).href;
const N = 2048;
/** How much of its colour lies over the map. */
const MUCH = 0.52;
const fragmentShader = `uniform sampler2D map;uniform vec4 box;uniform vec3 sun;uniform float show;varying vec3 o,n,p;
void main(){vec3 O=normalize(o);vec2 t=vec2(atan(O.x,O.z)/6.2831853+.5,asin(clamp(O.y,-1.,1.))/3.14159265+.5);t=(t-box.xy)/box.zw;
 if(t.x<0.||t.y<0.||t.x>1.||t.y>1.)discard;vec4 c=texture2D(map,t);vec3 N=normalize(n);float a=c.a*show*smoothstep(.02,.24,dot(N,normalize(cameraPosition-p)));if(a<.01)discard;
 gl_FragColor=vec4(c.rgb/max(c.a,.01)*mix(vec3(.62,.58,.74),vec3(1.),smoothstep(-.12,.3,dot(N,sun))),a*${MUCH});}`;

/** What lies over the globe: some of its countries, each in its colour. The coasts and borders of the map stay under it. */
export class Tints {
  readonly mesh: T.Mesh<T.SphereGeometry, T.ShaderMaterial>;
  readonly #canvas = document.createElement("canvas");
  readonly #map: T.CanvasTexture;
  readonly #off = new AbortController();
  #countries: readonly Country[] | null = null;
  #asked = false;
  #want: readonly Tint[] = [];
  #key = "";

  constructor() {
    this.#canvas.width = N;
    this.#canvas.height = N / 2;
    this.#map = new T.CanvasTexture(this.#canvas);
    this.#map.colorSpace = T.NoColorSpace;
    this.#map.anisotropy = 8;
    this.mesh = new T.Mesh(
      new T.SphereGeometry(R * 1.0015, 112, 64),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          map: { value: this.#map },
          box: { value: new T.Vector4(0, 0, 1, 1) },
          sun: { value: SUN },
          show: { value: 0 },
        },
        vertexShader:
          "varying vec3 o,n,p;void main(){o=position;n=mat3(modelMatrix)*position;vec4 q=modelMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}",
        fragmentShader,
      }),
    );
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
  }
  show(tints: readonly Tint[]) {
    this.#want = tints;
    if (!tints.length || this.#countries) return this.#draws();
    if (this.#asked) return;
    this.#asked = true;
    // Without it the globe is as it always was.
    loadEarth(lands, this.#off.signal)
      .then(({ countries }) => {
        this.#countries = countries;
        this.#draws();
      })
      .catch(() => {});
  }
  #draws() {
    const key = JSON.stringify(this.#want);
    if (!this.#countries || !this.#want.length || key === this.#key) return;
    this.#key = key;
    const all = this.#want.flatMap(({ id, color }) => {
      const land = this.#countries?.find((c) => c.id === id);
      return land ? [{ land, color }] : [];
    });
    const edge = (i: 0 | 1 | 2 | 3) => all.map(({ land }) => land.box[i]);
    // What lies on the other side of the sea, such as the last islands of Alaska, stays as it is.
    const [west, east] = [Math.max(-180, Math.min(...edge(0))), Math.min(180, Math.max(...edge(1)))];
    const [south, north] = [Math.min(...edge(2)), Math.max(...edge(3))];
    const c = this.#canvas.getContext("2d") as CanvasRenderingContext2D;
    c.clearRect(0, 0, N, N / 2);
    for (const { land, color } of all) {
      c.beginPath();
      for (const ring of land.rings) {
        ring.forEach(([x, y], i) => {
          c[i ? "lineTo" : "moveTo"](
            ((x - west) / (east - west)) * N,
            (1 - (y - south) / (north - south)) * (N / 2),
          );
        });
        c.closePath();
      }
      c.fillStyle = color;
      c.fill("evenodd");
    }
    this.#map.needsUpdate = true;
    this.mesh.material.uniforms.box?.value.set(
      (west + 180) / 360,
      (south + 90) / 180,
      (east - west) / 360,
      (north - south) / 180,
    );
  }
  step(dt: number, calm: boolean) {
    const show = this.mesh.material.uniforms.show as { value: number };
    const to = this.#want.length && this.#key ? 1 : 0;
    show.value += (to - show.value) * (calm ? 1 : 1 - Math.exp(-dt * 4));
    this.mesh.visible = show.value > 0.01;
  }
  dispose() {
    this.#off.abort();
    this.#map.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
