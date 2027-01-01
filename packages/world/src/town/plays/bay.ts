import * as T from "three";
import type { Heights } from "./island";
import { MIDST, NOISE, Setting, type Sheets, type Stood } from "./setting";

const sheets = {
  far: new URL("../../../assets/town/bay/far.avif", import.meta.url).href,
  sand: new URL("../../../assets/town/bay/sand.avif", import.meta.url).href,
  rock: new URL("../../../assets/town/bay/rock.avif", import.meta.url).href,
  wood: new URL("../../../assets/town/bay/wood.avif", import.meta.url).href,
  shore: new URL("../../../assets/town/bay/shore.avif", import.meta.url).href,
  things: new URL("../../../assets/town/bay/things.avif", import.meta.url).href,
};
/** Where the painting stands, and how far the ground goes to both sides and towards us. */
const FAR = 34;
const [SIDE, FRONT] = [46, 21] as const;
/** The island in the sea: how far away it begins, how wide and deep it is, and how high one line of the map is there. */
const ISLE = { up: [14, 14.5, 1.72], wide: [12.5, 14.5, 1.12] } as const;
const [ALONG, ACROSS] = [132, 104] as const;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (a: number, b: number, v: number) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
/** Where the sea ends: a bay that goes around whoever stands at the table. */
const shoreAt = (x: number) => -5 - 0.036 * x * x + 0.75 * Math.sin(x * 0.5 + 0.9) + 0.3 * Math.sin(x * 1.25);
const SHORE = "-5.-.036*x*x+.75*sin(x*.5+.9)+.3*sin(x*1.25)";
/** The sand lies still where one walks, and rises to both sides. */
const height = (x: number, z: number) =>
  ease(5, 11, Math.abs(x)) *
  ease(0.6, 3.5, z - shoreAt(x)) *
  (0.75 + 0.3 * Math.sin(x * 0.7 + 1) * Math.cos(z * 0.5));

/** Always the same numbers in the same places, for what is rough. */
const numbers = (() => {
  let s = 11;
  return Array.from({ length: 4096 }, () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  });
})();
const rough = (x: number, y: number) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - i, y - j].map((v) => v * v * (3 - 2 * v)) as [number, number];
  const q = (a: number, b: number) => numbers[((a & 63) * 64 + (b & 63)) & 4095] as number;
  return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g;
};

/** A bay, and in its sea the very island that stands on the table. It sinks and rises with it, and so does the sea. */
export class Bay extends Setting {
  /** How much of the island stands out of the sea, from 0 to 1, and how high the sea is, in lines of the map. */
  lift = 1;
  sea = 0;
  readonly #u = { lift: { value: 0 }, sea: { value: 0 }, high: { value: 1 } };
  #isle: T.Mesh | null = null;
  #size: readonly [number, number, number] = ISLE.up;
  #height: Heights | null = null;
  /** The shape changed, and isn't laid yet. */
  #other = false;

  protected sheets(): Sheets {
    return sheets;
  }
  /** Another island. It is laid when one is there to see it. */
  shape(height: Heights) {
    this.#height = height;
    this.#other = true;
  }
  protected build(tex: Readonly<Record<string, T.Texture>>, upright: boolean) {
    const { far, sand, rock, wood, shore, things } = tex;
    if (!far || !sand || !rock || !wood || !shore || !things) return;
    this.behind(far, {
      wide: upright ? 62 : 86,
      far: FAR,
      shift: upright ? 2 : 0,
      line: (462 * 1.8333 + 620) / 2166,
      high: 2.4,
    });
    this.group.add(this.#ground(sand, shore));
    this.#size = ISLE[upright ? "up" : "wide"];
    this.#u.high.value = this.#size[2];
    this.#isle = this.#island(rock, wood);
    this.#other = !!this.#height;
    this.group.add(this.#isle);
    const [fern, bush] = [
      [4, 2, 1000, 288],
      [4, 322, 800, 186],
    ] as const;
    const all: Stood[] = [
      { cut: fern, x: -11.6, z: -3.4, wide: 7.6, sways: true },
      { cut: bush, x: -12.2, z: 0.6, wide: 6.2, sways: true },
      { cut: fern, x: -15.5, z: -6.2, wide: 9, back: true, sways: true },
      { cut: fern, x: 12, z: -3.8, wide: 8, back: true, sways: true },
      { cut: bush, x: 12.4, z: 0.4, wide: 6.6, back: true, sways: true },
      { cut: fern, x: 16, z: -6.6, wide: 9, sways: true },
    ];
    this.stand(things, all, height);
  }
  /** The sand, the edge of the sea as it is painted, and the sea up to where the painting goes on. */
  #ground(sand: T.Texture, shore: T.Texture) {
    shore.wrapT = T.ClampToEdgeWrapping;
    const deep = FAR + FRONT - 0.5;
    const g = new T.PlaneGeometry(SIDE * 2, deep, 92, 70)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, FRONT - deep / 2);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)) - 0.01);
    g.computeVertexNormals();
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        uniforms: { t: { value: sand }, edge: { value: shore }, time: this.time },
        vertexShader:
          "varying vec3 p,n;void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 p,n;uniform sampler2D t,edge;uniform float time;${NOISE}
void main(){float x=p.x,n1=soft(p.xz*.5),n2=soft(p.xz*2.1),n3=soft(p.xz*7.);
// How far up the sand: below nothing is the sea. It comes and goes.
float e=p.z-(${SHORE})+(n2-.5)*.22+.22*sin(time*.7+x*.12);
vec3 land=texture2D(t,p.xz/vec2(6.2,7.4)).rgb;
land=mix(land,texture2D(t,p.zx/vec2(5.1,8.3)+.3).rgb,smoothstep(.35,.65,n1));
// Ripples that the wind made, and hollows.
float wave=sin(p.z*5.2+sin(x*.8)*1.6+n2*3.);land*=1.-.07*smoothstep(.2,1.,wave)*smoothstep(.35,.7,n1);
land*=.9+.2*soft(p.xz*.3+7.);
float light=dot(normalize(n),normalize(vec3(-.55,.72,.42)));land*=mix(vec3(.70,.70,.84),vec3(1.06,1.04,.98),smoothstep(.45,.82,light));
land=mix(land,land*vec3(.80,.72,.62),smoothstep(2.3,.9,e));
float d=-e,k=clamp(d/${(FAR - 5).toFixed(1)},0.,1.);
vec3 water=mix(vec3(.30,.60,.66),vec3(.16,.44,.62),smoothstep(.03,.34,k));water=mix(water,vec3(.52,.70,.76),smoothstep(.3,.9,k));
float r=soft(vec2(x*.55,p.z*3.4+sin(x*.4)+time*.25))*.6+soft(vec2(x*1.6,p.z*8.-time*.3))*.4;
water*=.9+.2*r;water+=vec3(.5,.55,.55)*smoothstep(.78,.84,r)*.45;
vec3 c=mix(water,land,smoothstep(-.1,.1,e));
// The edge itself is the one that is painted in the bay.
float v=(e+3.1)/4.9;vec3 s=texture2D(edge,vec2(x/12.5+.02*sin(time*.5),1.-clamp(v,.01,.99))).rgb;
c=mix(c,s,smoothstep(.02,.34,v)*smoothstep(.99,.80,v));
float end=${(FAR + MIDST).toFixed(1)}-length(vec2(x,p.z-${MIDST.toFixed(1)}));
gl_FragColor=vec4(c,smoothstep(.5,15.,end+(n1-.5)*2.4));}`,
      }),
    );
    m.renderOrder = -1;
    return m;
  }
  #island(rock: T.Texture, wood: T.Texture) {
    const g = new T.PlaneGeometry(1, 1, ALONG, ACROSS);
    g.setAttribute("high", new T.BufferAttribute(new Float32Array(g.getAttribute("position").count), 1));
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { ...this.#u, rock: { value: rock }, wood: { value: wood }, time: this.time },
        vertexShader:
          "attribute float high;uniform float lift;varying vec3 n,w;varying float h;void main(){n=normal;w=position;h=high-(1.-lift)*6.;vec3 p=position;p.y-=(1.-lift)*6.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
        // Trees where it is flat enough, rock where it is steep or high, and snow on top. The light comes from the left.
        fragmentShader: `uniform sampler2D rock,wood;uniform float high,sea,time;varying vec3 n,w;varying float h;${NOISE}
void main(){float up=h-sea;if(up<-.02)discard;
vec3 N=normalize(n);if(N.y<0.)N=-N;vec2 q=w.xy;float nz=soft(q*2.3)*.6+soft(q*6.)*.4,flatly=N.y;
vec3 r=texture2D(rock,q*vec2(.16,.2)).rgb*1.06,g=texture2D(wood,q*vec2(.2,.26)+w.xz*.03).rgb*1.28;
float trees=smoothstep(.46,.54,(flatly-.52)*1.5+(2.05-h)*.30+.42+(soft(q*.9+3.)-.5)*.75+(nz-.5)*.25);
vec3 c=mix(r,g,trees);
c=mix(c,vec3(.93,.95,1.),smoothstep(4.25,4.45,h+(nz-.5)*.6)*smoothstep(.35,.6,flatly));
float l=dot(N,normalize(vec3(-.75,.62,.55)));
c*=mix(vec3(.42,.47,.70),vec3(1.16,1.06,.88),smoothstep(.02,.40,l+(nz-.5)*.20));
c=mix(vec3(.95,.84,.62)*mix(vec3(.72,.74,.86),vec3(1.05),smoothstep(-.1,.3,l)),c,smoothstep(.10,.16,h+(nz-.5)*.10));
c=mix(vec3(1.),c,smoothstep(0.,.045,up-.012-.012*sin(time*1.3+w.x)+(nz-.5)*.04));
gl_FragColor=vec4(mix(c,vec3(.68,.80,.90),.16),1.);}`,
      }),
    );
    m.frustumCulled = false;
    return m;
  }
  #lay(of: Heights) {
    const g = this.#isle?.geometry;
    if (!g) return;
    const [far, wide, high] = this.#size;
    const p = g.getAttribute("position") as T.BufferAttribute;
    const own = g.getAttribute("high") as T.BufferAttribute;
    const deep = (wide * 4.3) / 5.6;
    for (let j = 0, i = 0; j <= ACROSS; j++)
      for (let k = 0; k <= ALONG; k++, i++) {
        const [u, v] = [k / ALONG, j / ACROSS];
        let h = 0;
        // Softer than the model, and then rough as rock is.
        for (const [a, b] of [
          [0, 0],
          [0.05, 0],
          [-0.05, 0],
          [0, 0.06],
          [0, -0.06],
        ] as const)
          h += of(u * 2 - 1 + a, v * 2 - 1 + b) / 5;
        const on = clamp(h * 1.4);
        const folds =
          Math.abs(rough(u * 17, v * 13) - 0.5) * -1.1 +
          0.28 +
          (rough(u * 41, v * 33) - 0.5) * 0.42 +
          (rough(u * 80, v * 62) - 0.5) * 0.16;
        h += on * folds * (0.34 + 0.2 * Math.min(1, h * 0.4));
        own.setX(i, h);
        p.setXYZ(i, (u - 0.5) * wide, Math.max(h, -0.3) * high, -far - (1 - v) * deep);
      }
    p.needsUpdate = own.needsUpdate = true;
    g.computeVertexNormals();
  }
  protected moves(dt: number) {
    if (this.#other && this.#height) {
      // A new one comes up out of the sea.
      this.#other = false;
      this.#lay(this.#height);
      if (!this.calm) this.#u.lift.value = Math.min(this.#u.lift.value, 0.35);
    }
    const k = this.calm ? 1 : 1 - Math.exp(-dt * 2.4);
    this.#u.lift.value += (this.lift - this.#u.lift.value) * k;
    this.#u.sea.value = this.sea;
    if (this.#isle) this.#isle.visible = this.#u.lift.value > 0.02;
  }
}
