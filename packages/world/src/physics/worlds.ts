import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { NOISE } from "./light";

/** The disc of stone that one stands on in every world: its middle, and how far it goes. The ruler stands at its far side. */
export const C = { x: 2.55, z: -2.2 };
export const DISC = 2.75;
/** Where one jumps: as far away as the ruler is and beside it, so that one reads on it how high the feet are. */
export const LEAP = { x: 3.62, z: -1.98 };
export const POST = { x: 3.9, z: -1.05 };
/** The arch on the other side of whoever jumps. It looks at the way, as the ruler does. */
export const ARCH = { x: 3.8, z: -3.62, turn: -Math.PI / 2 };

/** The worlds that one jumps in. The place where one stands is the same in all of them (ruler.ts). */
export const worlds = ["moon", "pluto", "mars", "mercury", "jupiter", "venus", "uranus", "neptune"] as const;
export type WorldId = (typeof worlds)[number];

type Rgb = readonly [r: number, g: number, b: number];
interface Look {
  /** The sky, from over one's head down to the ground. */
  sky: readonly [high: Rgb, low: Rgb];
  stars: number;
  /** The ground in the shade and in the sun. */
  ground: readonly [shade: Rgb, sun: Rgb, dust: Rgb];
  /** How high the hills are, how many pits there are, and how much of it is steps of rock. */
  hills: number;
  pits: number;
  steps: number;
  /** How high single peaks stand. */
  peaks?: number;
  /** How much of the air lies over what is far. */
  haze: number;
  /** The sun in the sky: how wide it is, in degrees. */
  disc: number;
  /** There is no ground, and one floats over clouds. */
  clouds?: true;
}
/** Out among the stars, where all of them are looked at together. */
export type Around = WorldId | "space";
const LOOKS: Record<Around, Look> = {
  space: { sky: [[0.035, 0.03, 0.1], [0.13, 0.1, 0.27]], stars: 1, ground: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], hills: 0, pits: 0, steps: 0, haze: 0, disc: 0 }, // biome-ignore format: in a line
  moon: { sky: [[0.025, 0.025, 0.06], [0.05, 0.05, 0.1]], stars: 1, ground: [[0.31, 0.3, 0.34], [0.8, 0.77, 0.74], [0.64, 0.61, 0.59]], hills: 7, pits: 1, steps: 0, haze: 0, disc: 0 }, // biome-ignore format: in a line
  pluto: { sky: [[0.04, 0.06, 0.2], [0.15, 0.2, 0.42]], stars: 0.8, ground: [[0.36, 0.26, 0.28], [0.93, 0.79, 0.7], [0.74, 0.5, 0.42]], hills: 9, pits: 0.35, steps: 0, peaks: 24, haze: 0.25, disc: 0.5 }, // biome-ignore format: in a line
  mars: { sky: [[0.56, 0.35, 0.3], [0.84, 0.6, 0.45]], stars: 0, ground: [[0.4, 0.13, 0.08], [0.88, 0.42, 0.2], [0.7, 0.3, 0.15]], hills: 4, pits: 0.35, steps: 1, haze: 0.5, disc: 1.5 }, // biome-ignore format: in a line
  mercury: { sky: [[0.03, 0.025, 0.04], [0.07, 0.055, 0.07]], stars: 0.6, ground: [[0.25, 0.2, 0.21], [0.78, 0.66, 0.55], [0.55, 0.45, 0.4]], hills: 4.5, pits: 1, steps: 0, haze: 0, disc: 6 }, // biome-ignore format: in a line
  jupiter: { sky: [[0.68, 0.5, 0.32], [0.93, 0.8, 0.58]], stars: 0, ground: [[0.68, 0.35, 0.16], [1, 0.94, 0.84], [0.88, 0.5, 0.22]], hills: 0, pits: 0, steps: 0, haze: 0.6, disc: 2, clouds: true }, // biome-ignore format: in a line
  venus: { sky: [[0.74, 0.5, 0.2], [0.96, 0.8, 0.46]], stars: 0, ground: [[0.66, 0.4, 0.14], [1, 0.92, 0.66], [0.86, 0.62, 0.28]], hills: 0, pits: 0, steps: 0, haze: 0.7, disc: 3, clouds: true }, // biome-ignore format: in a line
  uranus: { sky: [[0.2, 0.5, 0.6], [0.62, 0.88, 0.9]], stars: 0, ground: [[0.26, 0.56, 0.64], [0.93, 1, 1], [0.5, 0.8, 0.84]], hills: 0, pits: 0, steps: 0, haze: 0.6, disc: 0.7, clouds: true }, // biome-ignore format: in a line
  neptune: { sky: [[0.08, 0.17, 0.5], [0.3, 0.5, 0.86]], stars: 0.1, ground: [[0.12, 0.22, 0.58], [0.8, 0.9, 1], [0.26, 0.44, 0.84]], hills: 0, pits: 0, steps: 0, haze: 0.5, disc: 0.6, clouds: true }, // biome-ignore format: in a line
};
/** What colour the air of a world gives to what stands in it. */
export const lookOf = (id: WorldId) => LOOKS[id];
export const airOf = (id: Around): Rgb => {
  const { sky, haze } = LOOKS[id];
  const most = Math.max(...sky[1]);
  return sky[1].map((v) => 1 - haze * 0.6 * (1 - v / most)) as unknown as Rgb;
};
/** Where the light comes from there: from before, and from the left. */
export const SUN = new T.Vector3(-0.62, 0.42, -0.52).normalize();
/** So far below the disc the ground is. */
const LOW = 0.42;
const f = (v: number) => (Number.isInteger(v) ? `${v}.` : `${v}`);
const v3 = (c: Rgb) => `vec3(${c.map(f).join()})`;

/** How high the ground is. It is flat where one stands. */
const HEIGHT = ({ hills, steps, peaks }: Look) => `${NOISE}
float high(vec2 p){vec2 q=p-vec2(${f(C.x)},${f(C.z)});float r=length(q),k=smoothstep(5.,30.,r);
 float h=(vn(p*.045+4.)*.62+vn(p*.10+9.)*.27+vn(p*.23)*.11-.34)*${f(hills)}*k*(.55+r*.016);
 ${steps ? "float m=vn(p*.032+21.);h+=smoothstep(.615,.645,m)*(3.2+2.*vn(p*.2))*smoothstep(20.,42.,r)+smoothstep(.70,.72,m)*2.2*smoothstep(20.,42.,r);" : ""}
 ${peaks ? `float t=smoothstep(.50,1.,vn(p*.052+33.)+.10*vn(p*.21)+.05*vn(p*.6));h+=t*(${f(peaks)}+5.*vn(p*.2))*smoothstep(22.,44.,r);` : ""}
 return h+(vn(p*.9)-.5)*.16*smoothstep(3.,7.,r)-${f(LOW)};}`;
/** The ruler throws a long shadow over the ground. So does the disc, which is a little higher than it. */
const SHADE = `float shaded(vec3 p){vec2 s=normalize(vec2(${f(SUN.x)},${f(SUN.z)}));float t=${f(Math.hypot(SUN.x, SUN.z) / SUN.y)};
 vec2 q=p.xz-vec2(${f(POST.x)},${f(POST.z)});float a=-dot(q,s),b=abs(dot(q,vec2(-s.y,s.x))),w=.36;
 float l=smoothstep(w+.02,w-.02,b)*step(0.,a)*step(a,tall*t);
 vec2 d=p.xz+s*${f(LOW)}*t-vec2(${f(C.x)},${f(C.z)});return max(l,smoothstep(${f(DISC + 0.02)},${f(DISC - 0.02)},length(d)));}`;

function groundOf(look: Look, tall: T.IUniform<number>) {
  const [shade, sun, dust] = look.ground;
  return new T.ShaderMaterial({
    uniforms: { tall },
    vertexShader: `varying vec3 vP,vN;${HEIGHT(look)}
void main(){vec3 w=(modelMatrix*vec4(position,1.)).xyz;w.y=high(w.xz);float e=.35+.01*length(position.xz);
vN=normalize(vec3(high(w.xz-vec2(e,0.))-high(w.xz+vec2(e,0.)),2.*e,high(w.xz-vec2(0.,e))-high(w.xz+vec2(0.,e))));vP=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `precision highp float;varying vec3 vP,vN;uniform float tall;${NOISE}${SHADE}
float wave(vec2 p){vec2 q=p+(vn(p*.11)-.5)*vec2(5.,9.);return vn(q*vec2(.36,.15))*1.5+vn(q*vec2(1.25,.46)+7.)*.42+vn(q*vec2(3.6,1.5)+3.)*.12;}
// A pit in every cell: which way its wall leans, and the line of its rim.
vec3 pit(vec2 p,float some){vec2 i=floor(p),q=fract(p)-.5-.5*(vec2(hash(i),hash(i+7.))-.5);float r=.10+.22*hash(i+3.),d=length(q)/r;d+=(vn(q*9./r*.35+i)-.5)*.22;if(hash(i+11.)>some||d>1.6)return vec3(0.);
 vec2 o=q/max(1e-4,length(q));return vec3(o*(d<1.?smoothstep(.25,.95,d)*1.1:-.75*smoothstep(1.6,1.02,d)),smoothstep(.12,.0,abs(d-1.)));}
void main(){vec2 p=vP.xz;float far=distance(vP,cameraPosition);vec3 n=normalize(vN),s=${v3([SUN.x, SUN.y, SUN.z])};
 float line=0.,e_=.10+far*.006;
 // the dust lies in long waves, one over the other
 float w0=wave(p);vec2 g2=vec2(wave(p+vec2(e_,0.))-w0,wave(p+vec2(0.,e_))-w0)/e_;n=normalize(n-vec3(g2.x,0.,g2.y)*mix(.42,.24,smoothstep(8.,60.,far)));
 ${
   look.pits
     ? `vec3 a=pit(p*.085+3.,${f(0.4 * look.pits)}),b=pit(p*.31+1.7,${f(0.2 * look.pits)})*smoothstep(46.,24.,far),d=pit(p*.9,${f(0.16 * look.pits)})*smoothstep(26.,13.,far);
 n=normalize(n+vec3(a.x+b.x+d.x,0.,a.y+b.y+d.y)*.5);line=max(a.z*.22*smoothstep(70.,34.,far),max(b.z*.3,d.z*.34));`
     : ""
 }
 float g=vn(p*7.)*.5+vn(p*23.)*.5,wide=vn(p*.13);
 float l=dot(n,s)+(g-.5)*.09*smoothstep(40.,8.,far);
 // painted: soft where a wave is round, with one edge where it breaks
 float lit=.72*smoothstep(.05,.80,l)+.14*smoothstep(.27,.33,l)+.14*smoothstep(.55,.64,l);
 float flat_=1.-smoothstep(.30,.62,1.-vN.y);
 lit=mix(lit,0.,shaded(vP));
 vec3 c=mix(${v3(shade)},${v3(sun)},lit);c=mix(c,${v3(dust)}*(.35+.75*lit),.45*smoothstep(.42,.62,wide*.6+w0*.4));
 ${look.steps ? `float lay=fract(vP.y*1.15+vn(p*.3)*.5);c*=mix(1.,.72+.28*smoothstep(.30,.36,lay),1.-flat_);line=max(line,(1.-flat_)*smoothstep(.06,.02,abs(lay-.33)));` : ""}
 c*=.93+.14*g;
 // small stones, and the ink: on the dark side of a rim, and where a hill ends
 vec2 i=floor(p*2.6),q=fract(p*2.6)-.5-.55*(vec2(hash(i+5.),hash(i+9.))-.5);float r=.05+.13*hash(i+2.)*hash(i+4.),k=length(q*vec2(1.,1.35))/r,on=step(.45,hash(i+1.))*smoothstep(26.,12.,far);
 if(k<1.5&&on>0.){vec2 w=q+normalize(s.xz)*r*-.55;float sh=smoothstep(1.05,.95,length(w*vec2(1.,1.35))/r)*(1.-step(k,1.));c=mix(c,${v3(shade)}*.62,sh*on);
  c=mix(c,mix(${v3(shade)},${v3(sun)}*1.08,smoothstep(-.1,.0,dot(q,normalize(s.xz))/r+.25)),step(k,1.)*on);line=max(line,on*smoothstep(.16,.04,abs(k-1.)));}
 float edge=dot(n,normalize(cameraPosition-vP)),end=.5*smoothstep(fwidth(edge)*1.2+.01,.0,edge)*smoothstep(8.,18.,far);
 line=max(line*(1.-.55*lit),end);line*=.55+.45*smoothstep(.35,.55,vn(p*3.1));
 c=mix(c,vec3(.055,.045,.085),clamp(line*.9,0.,1.)*.85);
 c=mix(c,${v3(look.sky[1])},${f(look.haze)}*(1.-exp(-max(0.,far-14.)*.022)));
 gl_FragColor=vec4(c,1.);}`,
  });
}
/** Rocks, each with its own shadow on the ground. They are where the ground is, however high. */
const rocksOf = (look: Look) =>
  new T.ShaderMaterial({
    transparent: true,
    vertexShader: `attribute vec3 spot;varying vec3 vP,vN,vO;varying float flat_;${HEIGHT(look)}
void main(){vec3 w=(modelMatrix*vec4(position+vec3(spot.x,0.,spot.y),1.)).xyz;flat_=spot.z;vO=position;w.y+=high(flat_>.5?w.xz:(modelMatrix*vec4(spot.x,0.,spot.y,1.)).xz)+(flat_>.5?.06:0.);vN=normal;vP=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `precision highp float;varying vec3 vP,vN,vO;varying float flat_;${NOISE}
void main(){if(flat_>.5){float a=smoothstep(1.,.86,length(vN.xy));gl_FragColor=vec4(${v3(look.ground[0])}*.55,a*.72);return;}
 vec3 n=normalize(vN),e=normalize(cameraPosition-vP);float g=vn(vO.xy*6.+vO.z*5.)*.6+vn(vO.yz*19.+vO.x*9.)*.4,l=dot(n,${v3([SUN.x, SUN.y, SUN.z])})+(g-.5)*.5;
 vec3 c=mix(${v3(look.ground[0])}*.8,${v3(look.ground[1])}*.96,.55*smoothstep(.0,.06,l)+.45*smoothstep(.42,.55,l));c*=.84+.3*g;
 float far=distance(vP,cameraPosition);c=mix(c,vec3(.055,.045,.085),.75*smoothstep(.30,.16,dot(n,e))+.5*smoothstep(.79,.84,vn(vO.xy*vec2(5.,13.)+vO.z*7.)));
 c=mix(c,${v3(look.sky[1])},${f(look.haze)}*(1.-exp(-max(0.,far-14.)*.022)));gl_FragColor=vec4(c,1.);}`,
  });
/** Where they lie, seen from where one looks, and how big each is. */
function rocks() {
  const all: T.BufferGeometry[] = [];
  const give = (g: T.BufferGeometry, x: number, z: number, flat: number) => {
    const n = g.getAttribute("position").count;
    g.setAttribute("spot", new T.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [x, z, flat][i % 3] as number), 3)); // biome-ignore format: in a line
    g.deleteAttribute("uv");
    all.push(g);
  };
  const by = (k: number) => Math.abs(Math.sin(k * 127.1 + 3.7) * 43758.5453) % 1;
  for (let i = 0; i < 26; i++) {
    const x = 20 + 52 * by(i) ** 1.4;
    const z = (by(i + 40) - 0.5) * (x * 1.25);
    const r = (0.22 + 0.9 * by(i + 80) ** 3) * (0.7 + x * 0.018);
    const g = new T.IcosahedronGeometry(1, 2);
    const p = g.getAttribute("position") as T.BufferAttribute;
    const v = new T.Vector3();
    // Cut flat on some sides, as a stone that broke.
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k);
      for (let c = 0; c < 7; c++) {
        cut.set(by(i * 9 + c) - 0.5, by(i * 9 + c + 200) - 0.3, by(i * 9 + c + 400) - 0.5).normalize();
        const over = v.dot(cut) - (0.58 + 0.25 * by(i * 9 + c + 600));
        if (over > 0) v.addScaledVector(cut, -over);
      }
      p.setXYZ(k, v.x * r, v.y * r * 0.72 + r * 0.2, v.z * r * 1.25);
    }
    g.computeVertexNormals();
    give(g, x, z, 0);
    const s = new T.CircleGeometry(1, 18).toNonIndexed();
    const q = s.getAttribute("position") as T.BufferAttribute;
    const n = s.getAttribute("normal") as T.BufferAttribute;
    const way = Math.atan2(-SUN.z, -SUN.x);
    for (let k = 0; k < q.count; k++) {
      const [a, b] = [q.getX(k), q.getY(k)];
      n.setXYZ(k, a, b, 0);
      const [far, side] = [(a + 0.72) * r * 1.5, -b * r * 0.95];
      q.setXYZ(k, Math.cos(way) * far - Math.sin(way) * side, 0, Math.sin(way) * far + Math.cos(way) * side);
    }
    // The shadows come first, and the stones stand on them.
    give(s, x, z, 1);
  }
  return mergeGeometries(all) as T.BufferGeometry;
}
const cut = new T.Vector3();

/** The sky over it, and what hangs there. */
const skyOf = ({ sky: [high, low], stars, disc }: Look) =>
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    vertexShader:
      "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `precision highp float;varying vec3 d;${NOISE}
// A star is round and sharp however large the screen is.
vec3 star(vec2 a,float n,float some){float w=length(fwidth(a))*n*.6;vec2 i=floor(a*n),q=fract(a*n)-.5-.7*(vec2(hash(i),hash(i+5.))-.5);float h=hash(i+9.);if(h>some)return vec3(0.);
 float r=.018+.045*pow(hash(i+2.),5.),l=length(q);return mix(vec3(1.,.90,.74),vec3(.78,.88,1.),hash(i+3.))*(smoothstep(r+w,r,l)+.25*exp(-l*l/(r*r*9.)))*(.55+.45*hash(i+4.));}
void main(){vec3 n=normalize(d);float e=n.y;vec3 c=mix(${v3(low)},${v3(high)},smoothstep(-.02,.55,e+(vn(n.zy*5.)-.5)*.05));
 vec2 a=vec2(atan(n.z,n.x),asin(e));c+=(star(a,11.,.5)+star(a+3.,23.,.35)*.7)*${f(stars)}*smoothstep(-.02,.06,e);
 ${disc ? `vec3 s=normalize(vec3(.80,.34,-.42));float l=degrees(acos(clamp(dot(n,s),-1.,1.))),w=fwidth(l);c=mix(c,vec3(1.,.98,.92),smoothstep(${f(disc)}+w,${f(disc)}-w,l));c+=vec3(1.,.92,.78)*exp(-max(0.,l-${f(disc)})*.45)*.30;` : ""}
 gl_FragColor=vec4(c,1.);}`,
  });

/** Clouds as far as one sees, one bank behind the other, and no ground under them. */
const cloudsOf = ({ sky: [high, low], ground: [shade, sun, dust] }: Look, time: T.IUniform<number>) =>
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { time },
    vertexShader:
      "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `precision highp float;varying vec3 d;uniform float time;${NOISE}
// The top of a bank is made of round heaps, and each of them has smaller ones on it.
float heap(float x,float k){float i=floor(x),f=x-i,h=0.;for(float j=-1.;j<2.;j++){float q=hash(vec2(i+j,k)),r=.55+.5*hash(vec2(i+j,k+3.)),y=(f-j-.2-.6*q)/r;h=max(h,sqrt(max(0.,1.-y*y))*r);}return h;}
void main(){vec3 n=normalize(d);float a=atan(n.z,n.x),e=n.y;vec3 c=mix(${v3(low)},${v3(high)},smoothstep(-.02,.55,e+(vn(n.zy*5.)-.5)*.05));
 vec3 s=normalize(vec3(.80,.40,-.42));float l=degrees(acos(clamp(dot(n,s),-1.,1.))),w=fwidth(l);c=mix(c,vec3(1.,.97,.86),smoothstep(3.+w,3.-w,l));c+=vec3(1.,.90,.66)*exp(-max(0.,l-3.)*.25)*.22;
 float px=fwidth(e);for(float k=0.;k<9.;k++){
  float f=k/8.,size=mix(.13,.70,f*f),x=a/size+k*17.3+time*.004*(1.+k),top=.17-.10*k*(.55+.06*k);
  // whole mountains of it, and on them heaps that grow smaller and smaller
  float big=vn(vec2(x*.55,k*3.))*.75+vn(vec2(x*1.3,k*5.))*.25;
  top+=size*(.95*(big-.5)+.20*heap(x*1.2,k)+.10*heap(x*2.9+3.,k+20.)+.05*heap(x*6.7,k+40.)-.16);
  float in_=smoothstep(-px,px,top-e);if(in_<=0.)continue;
  float down=(top-e)/size;vec3 b=mix(${v3(dust)},${v3(sun)},step(.5,fract(k*.5+.25)));
  // each heap is round: bright above and to the left, and dark where the next one lies over it
  float fold=heap(x*1.5+down*.9,k+60.)*.55+heap(x*3.7-down*1.7,k+80.)*.30+vn(vec2(x*7.,down*9.))*.15;
  float l=.86-down*1.25+(fold-.55)*1.5,lit=.50*smoothstep(.0,.80,l)+.28*smoothstep(.40,.44,l)+.22*smoothstep(.08,.11,l);
  b=mix(${v3(shade)}*(.80+.20*step(.25,l)),b*.96,lit);b=mix(b,vec3(1.,.98,.92),.35*smoothstep(.10,.0,down)*(.3+.7*f));b*=.90+.20*vn(vec2(x*11.+down*9.,down*31.));
  float ink=.7*smoothstep(px*1.8,px*.5,top-e);b=mix(b,${v3(low)},(1.-f)*.34);b=mix(b,${v3(shade)}*.42,max(ink,.55*smoothstep(.035,.010,abs(l-.42))*smoothstep(.5,.7,vn(vec2(x*2.,k))))*(.45+.55*f));c=mix(c,b,in_);}
 gl_FragColor=vec4(c,1.);}`,
  });

/** The ground as far as one sees it from where one looks: finer close by. */
function fan() {
  const [rings, wide] = [44, 56];
  const at: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const r = 2 + 128 * (i / rings) ** 2.3;
    for (let j = 0; j <= wide; j++) {
      const a = ((j / wide - 0.5) * 150 * Math.PI) / 180;
      at.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      if (!i || !j) continue;
      const k = i * (wide + 1) + j;
      const up = k - wide - 1;
      index.push(up - 1, up, k - 1, up, k, k - 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}

interface Made {
  sky: T.ShaderMaterial;
  ground?: T.ShaderMaterial;
  rocks?: T.ShaderMaterial;
}
/** What is around the disc, in whichever world one is. */
export class Worlds {
  readonly group = new T.Group();
  readonly #tall: T.IUniform<number>;
  readonly #time: T.IUniform<number>;
  readonly #made = new Map<Around, Made>();
  readonly #sky = new T.Mesh(new T.SphereGeometry(300, 32, 20));
  readonly #ground = new T.Mesh(fan());
  readonly #rocks = new T.Mesh(rocks());
  readonly #earth: T.Mesh;
  constructor(globe: T.Texture | undefined, tall: T.IUniform<number>, time: T.IUniform<number>) {
    this.#tall = tall;
    this.#time = time;
    this.#earth = new T.Mesh(new T.SphereGeometry(1, 40, 24), earth(globe));
    this.#earth.scale.setScalar(6.6);
    this.#earth.rotation.set(0.3, 1.2, 0.2);
    this.#sky.renderOrder = -2;
    this.#ground.position.set(-11, 0, C.z);
    this.#rocks.position.copy(this.#ground.position);
    for (const m of [this.#sky, this.#ground, this.#rocks, this.#earth]) m.frustumCulled = false;
    this.group.add(this.#sky, this.#ground, this.#rocks, this.#earth);
    this.group.visible = false;
  }
  show(id: Around | null) {
    this.group.visible = !!id;
    if (!id) return;
    const look = LOOKS[id];
    let made = this.#made.get(id);
    if (!made) {
      if (id === "space") made = { sky: skyOf(look) };
      else
        made = look.clouds
          ? { sky: cloudsOf(look, this.#time) }
          : { sky: skyOf(look), ground: groundOf(look, this.#tall), rocks: rocksOf(look) };
      this.#made.set(id, made);
    }
    this.#sky.material = made.sky;
    this.#ground.visible = this.#rocks.visible = !!made.ground;
    if (made.rocks) this.#rocks.material = made.rocks;
    if (made.ground) this.#ground.material = made.ground;
    this.#earth.visible = id === "moon";
  }
  step(eye: T.Vector3, tall: boolean) {
    this.#sky.position.copy(eye);
    // It is finer where one looks from, and there is always some of it under that.
    this.#ground.position.x = Math.min(-11, eye.x - 1);
    this.#earth.position.set(eye.x + 100, eye.y + (tall ? 15 : 9), eye.z + (tall ? -6.6 : 61));
  }
}
const earth = (map: T.Texture | undefined) =>
  new T.ShaderMaterial({
    uniforms: { map: { value: map } },
    vertexShader:
      "varying vec3 vN,vP;varying vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}",
    fragmentShader: `precision highp float;varying vec3 vN,vP;varying vec2 vU;uniform sampler2D map;${NOISE}
void main(){vec3 n=normalize(vN),e=normalize(cameraPosition-vP),c=texture2D(map,vU).rgb;float d=smoothstep(-.04,.08,dot(n,${v3([SUN.x, SUN.y, SUN.z])})-.05),k=dot(n,e);
 float cloud=smoothstep(.60,.66,vn(vU*vec2(22.,15.))*.6+vn(vU*vec2(70.,50.))*.4);c=mix(c*1.05,vec3(.96,.98,1.),cloud*.9);
 c*=mix(vec3(.16,.20,.38),vec3(1.06),d);c=mix(c,vec3(.45,.75,1.),.6*smoothstep(.5,.15,k)*(.3+.7*d));c=mix(c,vec3(.05,.05,.12),smoothstep(.16,.08,k));gl_FragColor=vec4(c,1.);}`,
  });
