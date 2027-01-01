import * as T from "three";
import { FLAT, MIDST, NOISE, Setting, type Sheets } from "./setting";

const sheets = {
  valley: new URL("../../../assets/town/rift/valley.avif", import.meta.url).href,
  land: new URL("../../../assets/town/rift/land.avif", import.meta.url).href,
  mountains: new URL("../../../assets/town/rift/mountains.avif", import.meta.url).href,
  grass: new URL("../../../assets/town/rift/grass.avif", import.meta.url).href,
  crack: new URL("../../../assets/town/rift/crack.avif", import.meta.url).href,
  things: new URL("../../../assets/town/rift/things.avif", import.meta.url).href,
};
/** What stands at the end of the valley: a volcano, high folded mountains with snow, or only hills far away. */
export type End = "fire" | "snow" | "hills";
const ENDS: readonly End[] = ["fire", "snow", "hills"];
/** The painting and the sheet of what stands at its end, in pixels. */
const [VALLEY, SHEET] = [
  [2048, 1670],
  [2048, 832],
] as const;
/** Where each of them is on the sheet, and where it stands in the painting, upright and on its side: left, top, width, height. */
type Box = readonly [number, number, number, number];
const STANDS: Readonly<Record<End, { cut: Box; up: Box; wide: Box }>> = {
  fire: { cut: [8, 8, 984, 696], up: [446, 382, 1200, 848], wide: [701, 772, 665, 470] },
  snow: { cut: [1040, 8, 960, 480], up: [478, 690, 1104, 552], wide: [600, 810, 864, 432] },
  hills: { cut: [1040, 500, 805, 320], up: [643, 903, 805, 320], wide: [643, 903, 805, 320] },
};
/** Left, bottom, width and height, as a part of the whole. */
const partOf = ([x, y, w, h]: Box, [W, H]: readonly [number, number]) =>
  new T.Vector4(x / W, 1 - (y + h) / H, w / W, h / H);
/** Where the painting stands, and how far the ground goes to both sides and towards us. */
const FAR = 20;
const [SIDE, FRONT] = [46, 21] as const;
/** Where two plates go past each other, a line runs straight through the valley, and fields lie over it. */
const FAULT = 0.35;
/** How far each side goes along it, in metres. */
const SLIP = 1.15;
/** How far behind the model a road crosses it, and how wide it is. */
const ROAD = [5.4, 1.7] as const;
/** The crack goes from behind the model to the foot of the volcano. */
const CRACK = [1.9, 19.5] as const;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (a: number, b: number, v: number) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
/** How far aside the crack is, so far behind the model. */
const aside = (back: number, to: number) => {
  const q = clamp((back - CRACK[0]) / (CRACK[1] - CRACK[0]));
  return q * q * (3 - 2 * q) * to;
};
/** The plain lies still where one walks, and rolls where nobody does. */
const height = (x: number, z: number) => {
  const side = ease(4.8, 11, Math.abs(x));
  const back = ease(4, 9, -z) * 0.55;
  const rolls = 0.55 + 0.45 * Math.sin(x * 0.52 + 1.3) * Math.cos(z * 0.41 + x * 0.13);
  const free = ease(1.3, 4.5, Math.abs(x - aside(-z, 0.5)));
  return (
    (side * 1.05 + back * free * (1 - side)) * rolls + 0.07 * Math.sin(x * 2.1) * Math.sin(z * 1.7) * side
  );
};

/** A great valley. What happens to the plates happens here too, and at its end stands what comes of it. */
export class Rift extends Setting {
  /** How far the ground has opened, and how hot it is, from 0 to 1. */
  open = 0;
  heat = 0;
  /** What stands at its end, and how far it has risen, from 0 to 1. */
  end: End = "hills";
  rise = 1;
  /** How much of a fault is seen in the ground, and how far its two sides have gone past each other. */
  fault = 0;
  slip = 0;
  readonly #open = { value: 0 };
  readonly #heat = { value: 0 };

  readonly #rise = { value: 1 };
  readonly #fault = { value: 0 };
  readonly #slip = { value: 0 };
  readonly #ends = { value: new T.Vector3(0, 0, 1) };
  /** Nobody saw it yet, so it needn't change slowly. */
  #new = true;

  protected sheets(): Sheets {
    return sheets;
  }
  protected build(tex: Readonly<Record<string, T.Texture>>, upright: boolean) {
    const { valley, land, mountains, grass, crack, things } = tex;
    if (!valley || !land || !mountains || !grass || !crack || !things) return;
    mountains.wrapS = mountains.wrapT = T.ClampToEdgeWrapping;
    mountains.generateMipmaps = false;
    mountains.minFilter = T.LinearFilter;
    this.behind(
      valley,
      {
        wide: upright ? 46 : 64,
        far: FAR,
        shift: 0.4,
        line: (590 * 1.2047 + 520) / 1670,
        high: 1.15,
        falls: true,
        middle: {
          land,
          head: `uniform sampler2D peaks;uniform vec4 cut[3],stands[3];uniform vec3 ends;uniform float rise;
vec4 peak(vec4 a,vec4 b,vec2 v,float high){vec2 q=(v-b.xy)/b.zw;q.y/=high;
vec2 e=step(vec2(.002),q)*step(q,vec2(.998));return texture2D(peaks,a.xy+clamp(q,.002,.998)*a.zw)*e.x*e.y;}`,
          code: `vec3 m=c;
vec4 h=peak(cut[2],stands[2],v,1.);m=mix(m,h.rgb,h.a*ends.z);
vec4 s=peak(cut[1],stands[1],v,rise);m=mix(m,s.rgb,s.a*ends.y);
vec4 f=peak(cut[0],stands[0],v,1.);m=mix(m,f.rgb,f.a*ends.x);c=m;`,
          uniforms: {
            peaks: { value: mountains },
            cut: { value: ENDS.map((e) => partOf(STANDS[e].cut, SHEET)) },
            stands: { value: ENDS.map((e) => partOf(STANDS[e][upright ? "up" : "wide"], VALLEY)) },
            ends: this.#ends,
            rise: this.#rise,
          },
        },
      },
      this.#heat,
    );
    const to = upright ? 0.3 : 0.6;
    this.group.add(this.#plain(grass, to), this.#crack(crack, to));
    const [tree, boulder, rock, block, stone] = [
      [2, 2, 340, 505],
      [350, 2, 346, 182],
      [702, 2, 258, 98],
      [702, 110, 150, 93],
      [860, 110, 120, 51],
    ] as const;
    this.stand(
      things,
      [
        { cut: boulder, x: -6.3, z: -4.2, wide: 2.9 },
        { cut: block, x: -4.5, z: -3.3, wide: 0.95 },
        { cut: rock, x: 5.5, z: -5.6, wide: 2.5, back: true },
        { cut: stone, x: 4.2, z: -3.6, wide: 0.8 },
        { cut: stone, x: -3.3, z: -7.6, wide: 1 },
        { cut: block, x: 3.1, z: -9.6, wide: 1.3, back: true },
        { cut: rock, x: -5.2, z: -11, wide: 2.6 },
        { cut: boulder, x: 9.4, z: -9.5, wide: 3.6, back: true },
        { cut: stone, x: 6.1, z: -0.6, wide: 1 },
        { cut: boulder, x: 9.2, z: -2, wide: 2.7, back: true },
        { cut: block, x: 7.4, z: 2.3, wide: 1.1 },
        { cut: rock, x: -8.1, z: 0.4, wide: 2.2 },
        { cut: stone, x: -6.4, z: 3.2, wide: 0.9, back: true },
        { cut: tree, x: -11.5, z: -6.5, wide: 5.2, sways: true },
        { cut: tree, x: 13, z: -6, wide: 5.6, back: true, sways: true },
      ],
      height,
    );
  }
  #plain(grass: T.Texture, to: number) {
    const deep = FAR + FRONT;
    const g = new T.PlaneGeometry(SIDE * 2, deep, 90, 62)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, FRONT - deep / 2);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)) - 0.01);
    g.computeVertexNormals();
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        uniforms: {
          t: { value: grass },
          open: this.#open,
          time: this.time,
          fault: this.#fault,
          slip: this.#slip,
        },
        vertexShader:
          "varying vec3 p,n;void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 p,n;uniform sampler2D t;uniform float open,time,fault,slip;${NOISE}
float crack(float back){float q=clamp((back-${CRACK[0].toFixed(1)})/${(CRACK[1] - CRACK[0]).toFixed(1)},0.,1.);return q*q*(3.-2.*q)*${to.toFixed(2)};}
void main(){vec2 q=p.xz;float n1=soft(q*.45+3.),n2=soft(q*1.7),n3=soft(q*6.5);
// The same grass twice, turned and in another size, so that nobody sees where it begins again.
vec3 a=texture2D(t,q/vec2(5.6,5.6)).rgb,b=texture2D(t,vec2(q.y*.8+q.x*.35,q.x*.8-q.y*.35)/3.7+.37).rgb;
vec3 c=mix(a,b,smoothstep(.35,.65,n1+(n3-.5)*.3))*vec3(1.16,1.17,1.05);
c*=.86+.3*soft(q*.28+9.);
// Dry grass and bare ground.
float l=dot(c,vec3(.33));
c=mix(c,l*vec3(1.42,1.16,.62)+vec3(.03,.02,0.),.62*smoothstep(.5,.72,soft(q*.33+21.)+(n2-.5)*.25));
vec3 earth=vec3(.52,.40,.27)*(.62+.62*n3)*(.74+.5*n2)*(.9+.2*soft(q*19.));
// A trodden way that winds through the valley.
float way=abs(q.x+3.4-1.5*sin(q.y*.33)+.05*q.y)-.5+(n2-.5)*.5+(n3-.5)*.22;
float bare=1.-smoothstep(-.02,.07,way);
float spots=smoothstep(.75,.79,soft(q*.62+40.)+(n3-.5)*.16)*step(4.2,abs(q.x)+max(0.,-q.y-4.));
bare=max(bare,spots);
float back=-q.y,off=abs(q.x-crack(back)),near=step(${CRACK[0].toFixed(1)},back);
// Along the crack the grass has gone, and small cracks run out of it.
bare=max(bare,near*open*(1.-smoothstep(1.35,1.5,off+(n2-.5)*.9+(n3-.5)*.3)));
c=mix(c,earth,bare);
c*=1.-.28*(1.-smoothstep(.0,.07,abs(way)));
float vein=abs(soft(q*1.15+60.)-.5+(n3-.5)*.05);
float thin=(1.-smoothstep(.008,.028,vein))*near*(1.-smoothstep(1.,4.4,off+n1))*(.35+.65*open);
c=mix(c,mix(vec3(.16,.10,.10),vec3(1.,.5,.14),open*(1.-smoothstep(.6,2.2,off))),thin*.85);
// Fields over the line where the plates go past each other, and each side of them goes with its own plate.
float side=q.x<${FAULT.toFixed(2)}?-1.:1.,zone=fault*smoothstep(1.7,2.6,back)*smoothstep(15.5,12.5,back+n1)*smoothstep(13.,11.5,abs(q.x)+n1*1.6);
float row=q.y-side*slip*${SLIP.toFixed(2)}+.12*sin(q.x*.7),nth=floor(row/2.1),in_=fract(row/2.1);
float kind=fract(nth*.381966+.1),rows=.5+.5*sin(row*21.+n3*.8);
vec3 field=kind<.36?vec3(.80,.63,.27):kind<.68?vec3(.42,.52,.20):vec3(.55,.39,.25);
field*=(.80+.30*rows)*(.84+.32*n2);
field=mix(field,vec3(.25,.33,.14)*(.7+.7*n3),smoothstep(.10,.05,in_)+smoothstep(.94,.98,in_));
c=mix(c,field,zone);
// A road over the fields, which breaks where the line is.
float road=(back+side*slip*${SLIP.toFixed(2)}-${ROAD[0].toFixed(2)})/${ROAD[1].toFixed(2)}+.5,on=step(0.,road)*step(road,1.)*fault;
vec3 tar=vec3(.33,.32,.36)*(.86+.22*n3);tar=mix(tar,vec3(.96,.90,.74),step(abs(road-.5),.05)*step(fract(q.x/1.5),.6)+step(.93,road)+step(road,.07));
c=mix(c,tar,on);
float cut=abs(q.x-${FAULT.toFixed(2)}+(n2-.5)*.10+(n3-.5)*.07)*(1.+smoothstep(0.,7.,q.y)*1.5),along=fault*smoothstep(-16.,-9.,back);
c=mix(c,earth*1.1,along*(1.-smoothstep(.16,.34,cut+(n3-.5)*.14)));
c=mix(c,vec3(.17,.11,.10),along*(1.-smoothstep(.035,.07,cut-.03*slip)));
// The light comes from the upper left, and the folds of the ground show in it.
float light=dot(normalize(n),normalize(vec3(-.55,.72,.42)));
c*=mix(vec3(.62,.64,.80),vec3(1.14,1.08,.94),smoothstep(.42,.84,light));
c+=vec3(.95,.36,.08)*open*near*exp(-off*.85)*(.30+.05*sin(time*2.3));
// Far away it becomes the plain of the painting, in its colour and without an edge.
float end=${(FAR + MIDST).toFixed(1)}-length(vec2(q.x,q.y-${MIDST.toFixed(1)}));
float away=smoothstep(16.,5.,end);
c=mix(c,vec3(.585,.536,.24)*(.84+.32*n2)*(.9+.2*n3),away*.72);
gl_FragColor=vec4(c,1.-smoothstep(11.,.8,end+(n1-.5)*5.+(n2-.5)*2.4));}`,
      }),
    );
    m.renderOrder = -1;
    return m;
  }
  #crack(map: T.Texture, to: number) {
    map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
    const g = new T.PlaneGeometry(4.4, 1, 6, 24).rotateX(-Math.PI / 2);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const q = 0.5 - p.getZ(i);
      const back = CRACK[0] + q * (CRACK[1] - CRACK[0]);
      p.setXYZ(i, p.getX(i) * (1 - 0.55 * q * q) + aside(back, to), 0.035, -back);
    }
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { t: { value: map }, open: this.#open, time: this.time },
        vertexShader: FLAT,
        // It runs from the model to the mountain, and opens while the plates go apart.
        fragmentShader: `varying vec2 v;uniform sampler2D t;uniform float open,time;${NOISE}
void main(){float wide=smoothstep(0.,1.,open*1.7-v.y*.7);if(wide<.01)discard;
vec2 q=vec2(.5+(v.x-.5)/max(wide,.02),v.y*.8);if(abs(q.x-.5)>.5)discard;vec4 c=texture2D(t,q);
float hot=smoothstep(.55,.8,c.r)*smoothstep(.45,.2,c.b);
c.rgb*=1.+hot*(.34*(soft(vec2(v.x*26.,v.y*60.-time*.9))-.5));
c.a*=smoothstep(1.,.82,v.y);gl_FragColor=c;}`,
      }),
    );
    return m;
  }
  protected moves(dt: number) {
    const k = this.calm || this.#new ? 1 : 1 - Math.exp(-dt * 5);
    const slow = this.calm || this.#new ? 1 : 1 - Math.exp(-dt * 2.2);
    this.#new = false;
    const e = this.#ends.value;
    ENDS.forEach((end, i) => {
      e.setComponent(i, e.getComponent(i) + ((this.end === end ? 1 : 0) - e.getComponent(i)) * slow);
    });
    this.#rise.value = 0.66 + 0.34 * ease(0, 1, this.rise);
    this.#fault.value += (this.fault - this.#fault.value) * slow;
    this.#slip.value += (this.slip - this.#slip.value) * k;
    this.#open.value += (this.open - this.#open.value) * k;
    this.#heat.value += (this.heat - this.#heat.value) * k;
  }
}
