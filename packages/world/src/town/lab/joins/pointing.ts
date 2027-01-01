import * as T from "three";
import type { Tile } from "../table";
import { NOISE } from "./noise";

const over = { transparent: true, depthWrite: false } as const;
/** A flat picture that always faces the eye: its middle is where the thing stands, and `size` how wide and high it is. */
const FACES =
  "uniform vec2 size;varying vec2 q;void main(){q=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*size;gl_Position=projectionMatrix*p;}";
const [W, H] = [240, 320];
/** How much of the picture is the tile, and not the name below it. */
const FACE = { x: 25, y: 15, w: 190, h: 206 };

/** The line of light from a finger to a tile of the wall, and that tile, which comes out of the wall with its name. */
export class Pointing {
  readonly group = new T.Group();
  #canvas: HTMLCanvasElement | null = null;
  readonly #map = new T.Texture();
  readonly #ray = {
    a: { value: new T.Vector3() },
    b: { value: new T.Vector3() },
    k: { value: 0 },
    time: { value: 0 },
    pull: { value: 0 },
  };
  readonly #tile = { map: { value: this.#map }, show: { value: 0 }, size: { value: new T.Vector2() } };
  readonly #glow = { k: { value: 0 }, size: { value: new T.Vector2() } };
  readonly #hint = { k: { value: 0 }, size: { value: new T.Vector2(2.7, 3) } };
  readonly #beam: T.Mesh;
  readonly #out: T.Group;
  readonly #there: T.Mesh;
  #drawn = 0;

  constructor() {
    this.#map.generateMipmaps = false;
    this.#map.minFilter = T.LinearFilter;
    const ray = new T.Mesh(
      new T.PlaneGeometry(1, 1, 1, 24),
      new T.ShaderMaterial({
        ...over,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        uniforms: this.#ray,
        vertexShader:
          "uniform vec3 a,b;varying vec2 q;void main(){q=uv;vec3 c=mix(a,b,uv.y),s=normalize(cross(b-a,cameraPosition-c));gl_Position=projectionMatrix*viewMatrix*vec4(c+s*(uv.x-.5)*mix(.16,.95,uv.y),1.);}",
        // It runs to the wall, and back to the hand while something is taken.
        fragmentShader: `${NOISE}uniform float time,k,pull;varying vec2 q;void main(){float x=abs(q.x-.5)*2.,w=exp(-x*x*90.),h=exp(-x*x*9.)*(1.-x),n=vn(vec2(q.x*3.,q.y*26.-time*9.*(1.-2.*pull)));vec3 c=vec3(.42,.86,1.);gl_FragColor=vec4((mix(c,vec3(1.),.8)*w*(.75+.5*n)+c*h*(.16+.24*n))*smoothstep(0.,.03,q.y)*k,1.);}`,
      }),
    );
    ray.frustumCulled = false;
    ray.renderOrder = 9;
    // Light round a tile: outside of its edge only, so that its letter stays clear.
    const halo = (u: { k: T.IUniform<number>; size: T.IUniform<T.Vector2> }, order: number) => {
      const mesh = new T.Mesh(
        new T.PlaneGeometry(1, 1),
        new T.ShaderMaterial({
          ...over,
          depthTest: false,
          blending: T.AdditiveBlending,
          uniforms: u,
          vertexShader: FACES,
          fragmentShader:
            "uniform float k;uniform vec2 size;varying vec2 q;void main(){vec2 d=abs(q-.5)*size*1.28-vec2(.28,.315)*size;float e=length(max(d,0.))+min(max(d.x,d.y),0.);gl_FragColor=vec4(vec3(.45,.88,1.)*step(0.,e)*(exp(-e*4.)*.55+exp(-e*1.4)*.12)*k*smoothstep(.22,.05,e/size.x),1.);}",
        }),
      );
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      return mesh;
    };
    const face = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        ...over,
        depthTest: false,
        uniforms: this.#tile,
        vertexShader: FACES,
        fragmentShader:
          "uniform sampler2D map;uniform float show;varying vec2 q;void main(){vec4 c=texture2D(map,q);gl_FragColor=vec4(c.rgb,c.a*show);}",
      }),
    );
    face.frustumCulled = false;
    face.renderOrder = 14;
    this.#beam = ray;
    this.#there = halo(this.#hint, 8);
    this.#out = new T.Group().add(halo(this.#glow, 13), face);
    this.group.add(ray, this.#out, this.#there);
  }

  /**
   * One picture. `from`: the finger. `to`: where the light is now. `at`: where the tile has come to, `size` metres wide.
   * `k`: how much of all of it there is, `pop`: how far the tile is out, and `took`: 1 when it was taken just now, and then less.
   */
  show(
    tile: Tile,
    o: {
      from: T.Vector3;
      to: T.Vector3;
      at: T.Vector3;
      size: number;
      k: number;
      pop: number;
      took: number;
      time: number;
    },
  ) {
    this.#out.visible = o.k > 0.01;
    this.#beam.visible = o.k > 0.01;
    if (o.k <= 0.01) return;
    if (this.#drawn !== tile.number) this.#paint(tile);
    const wide = o.size * (0.75 + 0.25 * o.pop);
    const high = (wide * H) / W;
    this.#out.position.copy(o.at);
    // The middle of the picture is below the middle of the tile, because the name is there too.
    for (const u of [this.#tile, this.#glow]) u.size.value.set(wide, high);
    this.#out.children[0]?.position.set(0, high * 0.14, 0);
    this.#glow.size.value.set(wide * 1.7, high * 1.3);
    this.#tile.show.value = o.k * o.pop;
    this.#glow.k.value = o.k * o.pop * (1 + 1.2 * o.took);
    this.#ray.a.value.copy(o.from);
    this.#ray.b.value.copy(o.to).lerp(v.copy(o.at).setY(o.at.y - high * 0.52), o.pop);
    this.#ray.k.value = o.k;
    this.#ray.time.value = o.time;
    this.#ray.pull.value = o.took > 0 ? 1 : 0;
  }
  /** A light on the wall, for whoever asked where something is. */
  hint(at: T.Vector3 | null, k: number) {
    this.#there.visible = !!at && k > 0.01;
    if (at) this.#there.position.copy(at);
    this.#hint.k.value = k;
  }
  #paint({ symbol, name, number, colour }: Tile) {
    this.#drawn = number;
    if (!this.#canvas) {
      this.#canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
      this.#map.image = this.#canvas;
    }
    const x = this.#canvas.getContext("2d");
    if (!x) return;
    const { x: a, y: b, w, h } = FACE;
    x.clearRect(0, 0, W, H);
    // The colours of the wall are those of the books in the light of the evening.
    const c = evening(colour);
    x.fillStyle = `rgb(${c.map((n) => Math.round(n * 255)).join(",")})`;
    x.beginPath();
    x.roundRect(a, b, w, h, 16);
    x.fill();
    const g = x.createLinearGradient(0, b, 0, b + h);
    g.addColorStop(0, "rgba(255,255,255,.16)");
    g.addColorStop(0.5, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(10,10,40,.3)");
    x.fillStyle = g;
    x.fill();
    x.lineWidth = 4;
    x.strokeStyle = "rgba(255,255,255,.95)";
    x.stroke();
    const pale = c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1 > 0.62;
    const word = (t: string, px: number, u: number, v_: number, blur: number, much = 1) => {
      x.font = `600 ${px}px "Rubik Variable", sans-serif`;
      x.shadowBlur = blur;
      for (let i = 0; i < much; i++) x.fillText(t, u, v_);
    };
    x.fillStyle = pale ? "#1c2040" : "#fff";
    x.shadowColor = pale ? "transparent" : "rgba(8,12,30,.6)";
    x.textAlign = "left";
    word(String(number), 30, a + 14, b + 36, 6);
    x.textAlign = "center";
    word(symbol, 106, W / 2, b + 145, 8);
    x.fillStyle = "#fff";
    x.shadowColor = "rgba(8,12,22,.95)";
    x.direction = "rtl";
    word(name, name.length > 6 ? 46 : 62, W / 2, 288, 12, 3);
    x.shadowBlur = 0;
    this.#map.needsUpdate = true;
  }
  dispose() {
    this.#map.dispose();
  }
}
/** A colour of a tile as it is in the evening of the street. */
export function evening(colour: string): [number, number, number] {
  const n = Number.parseInt(colour.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c, i) =>
    Math.min(1, ((c / 255) * 0.66 + ([0.44, 0.46, 0.7][i] as number) * 0.34) * 0.96),
  ) as [number, number, number];
}
const v = new T.Vector3();
