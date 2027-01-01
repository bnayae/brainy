import * as T from "three";
import type { Shot, Stage } from "../live";
import type { Hue } from "./paint";

/** The board on the ground: how wide it is, where its middle is, and its stones, as they lie in its painting. */
const WIDE = 12.324;
const MID = -3.2;
const FIRST = 0.073;
const NEXT = 0.095;
export const SIDE = 10;
/** The middle of a stone: the floors go towards the player, and the columns to the right. */
export const stoneAt = (floors: number, columns: number): [x: number, z: number] => [
  (FIRST + NEXT * (columns - 1) - 0.5) * WIDE,
  MID + (FIRST + NEXT * (floors - 1) - 0.5) * WIDE,
];
/** The stone that somebody stands on, or null beside the board. */
export function stoneOf(x: number, z: number): { floors: number; columns: number } | null {
  const of = (v: number) => Math.floor((v / WIDE + 0.5 - FIRST) / NEXT + 0.5) + 1;
  const [floors, columns] = [of(z - MID), of(x)];
  return floors >= 1 && columns >= 1 && floors <= SIDE && columns <= SIDE ? { floors, columns } : null;
}
/** The house stands so far back, and a window of it is here. */
const HOUSE = -26;
/** How high the numbers of the columns are. */
const TOP = 37.8;
const window = (floor: number, column: number): [x: number, y: number, z: number] => [
  ((0.1595 + 0.08075 * (column - 1)) * 1.0917 - 0.5459) * 30.2,
  8.2 + (floor - 1) * 3.05,
  HOUSE,
];

/** A light on a stone or in a window: its colour, and how much of it there is, from 0 to 1. */
export interface Glow {
  hue: Hue;
  much: number;
}
export type Glows = (floors: number, columns: number) => Glow | null;
/** A line of light around a rectangle that begins in the corner. */
export interface Round {
  floors: number;
  columns: number;
  hue: Hue;
}
const ROUNDS = 5;

/** The lights of ten times ten, on their way to what they should be. */
class Lights {
  readonly map = new T.DataTexture(new Uint8Array(SIDE * SIDE * 4), SIDE, SIDE);
  #to: { hue: Hue; much: number; wait: number }[] = [];
  #now = new Float32Array(SIDE * SIDE * 4);
  #moves = false;
  constructor() {
    this.map.needsUpdate = true;
  }
  /** `after`: how long a light waits before it changes, in seconds. */
  set(of: Glows, after: (floors: number, columns: number) => number = () => 0) {
    this.#to = Array.from({ length: SIDE * SIDE }, (_, i) => {
      const [floors, columns] = [Math.floor(i / SIDE) + 1, (i % SIDE) + 1];
      const glow = of(floors, columns);
      return { hue: glow?.hue ?? [0, 0, 0], much: glow?.much ?? 0, wait: after(floors, columns) };
    });
    this.#moves = true;
  }
  step(dt: number, calm: boolean) {
    if (!this.#moves) return;
    let moves = false;
    const k = calm ? 1 : 1 - Math.exp(-dt * 11);
    const data = this.map.image.data as Uint8Array;
    this.#to.forEach((to, i) => {
      to.wait = calm ? 0 : to.wait - dt;
      if (to.wait > 0) {
        moves = true;
        return;
      }
      const at = i * 4;
      const much = this.#now[at + 3] ?? 0;
      // What was dark begins in its own colour.
      for (let c = 0; c < 3; c++) {
        const was = this.#now[at + c] ?? 0;
        const goal = to.much ? (to.hue[c] ?? 0) : was;
        this.#now[at + c] = much < 0.02 ? goal : was + (goal - was) * k;
      }
      const next = much + (to.much - much) * k;
      this.#now[at + 3] = Math.abs(next - to.much) < 0.004 ? to.much : next;
      if (this.#now[at + 3] !== to.much) moves = true;
      for (let c = 0; c < 4; c++) data[at + c] = Math.round(255 * (this.#now[at + c] ?? 0));
    });
    // Once more after the last one, for the colours.
    this.#moves =
      moves ||
      this.#to.some(
        (to, i) => to.much > 0 && to.hue.some((v, c) => Math.abs(v - (this.#now[i * 4 + c] ?? 0)) > 0.01),
      );
    this.map.needsUpdate = true;
  }
  dispose() {
    this.map.dispose();
  }
}

/** The stones, over the painting of the board: which of them say their number, and the light in them. */
const FLOOR = `uniform sampler2D lit;uniform float told;
 vec3 stones(vec3 c,vec2 q,inout float on){vec2 p=vec2(q.x+.5,q.y+.5),s=(p-${FIRST.toFixed(3)})/${NEXT.toFixed(3)},n=floor(s+.5),l=s-n;
 if(n.x<0.||n.y<0.||n.x>9.||n.y>9.)return c;vec2 dx=dFdx(p),dy=dFdy(p),from=p;
 if(told<.99&&n.x>0.&&n.y>0.){vec2 o=p;if(n.x==n.y)o.x+=n.x<9.?${NEXT.toFixed(3)}:-${NEXT.toFixed(3)};if(abs(l.x)<.40&&abs(l.y)<.25)o.y+=(l.y<0.?-1.:1.)*.0225;from=o;
  vec3 bare=pow(textureGrad(table,vec2(from.x,1.-from.y),dx*vec2(1.,-1.),dy*vec2(1.,-1.)).rgb,vec3(.80))*vec3(1.22,1.16,1.06);c=mix(bare,c,told);}
 vec4 g=texelFetch(lit,ivec2(n),0);if(g.a<.004)return c;
 float e=max(abs(l.x),abs(l.y)),w=fwidth(e)+.004,in_=smoothstep(.47+w,.47-w,e),line=in_*smoothstep(.425-w,.425+w,e),ink=smoothstep(.30,.52,dot(textureGrad(table,vec2(from.x,1.-from.y),dx*vec2(1.,-1.),dy*vec2(1.,-1.)).rgb,vec3(.3,.59,.11)));
 vec3 plate=mix(g.rgb*1.12,min(vec3(1.35),g.rgb*.55+.72),exp(-dot(l,l)*9.)*.75)*mix(.30,1.,ink);plate=mix(plate,vec3(1.25,1.2,1.1),line*.9);
 on=max(on,g.a*in_);return mix(c,plate,g.a*in_*.9);}`;

/** The house, over its painting: it is dark until somebody lights it, and its floors are counted from the ground. */
const WALL = `uniform sampler2D lit;uniform vec2 said;uniform vec4 rounds[${ROUNDS}];uniform vec3 hues[${ROUNDS}];
 vec4 house(vec4 t){vec2 p=vec2(vU.x*1000.,(1.-vU.y)*1333.57),s=p,dx=dFdx(vU),dy=dFdy(vU);const float DX=80.75,DY=91.1;
 if(p.y<120.||p.y>1096.||p.x<60.||p.x>945.)return t;
 vec2 n=floor(vec2((p.x-124.)/DX,(p.y-184.5)/DY)),l=p-vec2(124.+n.x*DX,184.5+n.y*DY);bool pane=n.x>=0.&&n.x<10.&&n.y>=0.&&n.y<10.&&l.x<71.&&l.y<63.;
 if(pane){float r=10.-n.y,q=n.x+1.;vec4 g=texelFetch(lit,ivec2(int(q)-1,int(r)-1),0);
  vec2 a=vec2(8.+mod(r*3.+q,2.),mod(r+q,7.)),b=vec2(mod(r+q*2.,7.),mod(r*3.+q,6.));
  vec3 dark=textureGrad(map,vec2((124.+a.x*DX+l.x)/1000.,1.-(184.5+a.y*DY+l.y)/1333.57),dx,dy).rgb,warm=textureGrad(map,vec2((124.+b.x*DX+l.x)/1000.,1.-(184.5+b.y*DY+l.y)/1333.57),dx,dy).rgb;
  float in_=step(3.,l.x)*step(3.,l.y)*step(l.x,68.)*step(l.y,60.),much=max(warm.r,max(warm.g,warm.b));warm=min(vec3(1.),warm+vec3(.30,.19,.04)*in_);
  float tint=in_*(1.-smoothstep(.05,.2,distance(g.rgb,vec3(1.,.72,.28))));vec3 other=mix(warm,g.rgb*(.34+.78*much),.82);
  t.rgb=mix(dark,mix(other,warm,max(tint,1.-in_)),g.a);}
 else{if(p.y>179.5&&p.y<908.2&&p.x>104.&&p.x<127.){float j=floor((p.y-179.5)/DY);s.y+=(8.+mod(j,2.)-j)*DY;}
  else{if(p.x>756.&&p.x<772.&&p.y>174.&&p.y<828.)s.x+=81.;
   else if(p.y>174.&&p.y<188.&&p.x>113.&&p.x<759.)s.x=839.75+mod(p.x-113.,DX);if(p.y>806.&&p.y<829.&&p.x>105.&&p.x<775.)s.y+=DY;}
  if(s!=p)t.rgb=textureGrad(map,vec2(s.x/1000.,1.-s.y/1333.57),dx,dy).rgb;
  // The numbers of the floors go up from the ground, and the two that are sent are bright.
  float j=floor((p.y-181.)/DY),i=floor((p.x-119.)/DX);bool side=p.x>66.&&p.x<104.&&j>=0.&&j<10.,top=p.y>130.&&p.y<172.&&i>=0.&&i<10.;
  if(side||top){if(side)t.rgb=textureGrad(map,vec2(vU.x,1.-(p.y+(9.-2.*j)*DY)/1333.57),dx,dy).rgb;
   float ink=max(1.-smoothstep(.28,.44,t.g*.6+t.b*.4),smoothstep(.16,.32,t.r-t.g));vec3 wall=textureGrad(map,vec2((side?112.:p.x)/1000.,1.-(side?p.y:125.)/1333.57),dx,dy).rgb;
   bool mine=side?said.x==10.-j:said.y==i+1.;t.rgb=mix(mix(t.rgb,wall,smoothstep(.03,.12,t.r-t.g)),mine?vec3(1.3,1.02,.42):vec3(.17,.18,.23),ink);}}
 for(int i=0;i<${ROUNDS};i++){vec4 o=rounds[i];if(o.w<.01)continue;vec2 lo=vec2(118.,184.5+(10.-o.x)*DY-6.),hi=vec2(118.+o.y*DX,184.5+9.*DY+69.),m=(lo+hi)*.5,h=(hi-lo)*.5;vec2 d=abs(p-m)-h+8.;
  float e=abs(length(max(d,0.))+min(max(d.x,d.y),0.)-8.),w=fwidth(e);t.rgb=mix(t.rgb,mix(hues[i]*1.25,vec3(1.25),smoothstep(2.4+w,1.-w,e)),smoothstep(5.5+w,3.5-w,e)*o.w);t.rgb+=hues[i]*.34*exp(-e*.11)*o.w;}
 return t;}`;

/** The street of the times tables while one plays there: the board that lights up under the feet, and the house that answers. */
export class TimesHouse {
  readonly #floor = new Lights();
  readonly #house = new Lights();
  readonly #calm: boolean;
  readonly #told = { value: 1 };
  #tell = 1;
  readonly #said = { value: new T.Vector2() };
  readonly #rounds = { value: Array.from({ length: ROUNDS }, () => new T.Vector4()) };
  readonly #hues = { value: Array.from({ length: ROUNDS }, () => new T.Vector3()) };
  #show: readonly Round[] = [];

  constructor({ scene, calm }: Stage) {
    this.#calm = calm;
    const { ground } = scene;
    Object.assign(ground.material.uniforms, { lit: { value: this.#floor.map }, told: this.#told });
    ground.material.fragmentShader = ground.material.fragmentShader
      .replace("void main(){", `${FLOOR}\n void main(){`)
      .replace("on=1.;}", "on=1.;c=stones(c,q,on);}");
    for (const m of new Set(scene.wears("table").map((o) => o.material))) {
      Object.assign(m.uniforms, {
        lit: { value: this.#house.map },
        said: this.#said,
        rounds: this.#rounds,
        hues: this.#hues,
      });
      m.fragmentShader = m.fragmentShader
        .replace("void main(){", `${WALL}\n void main(){`)
        .replace("vec4 t=texture2D(map,vU);", "vec4 t=house(texture2D(map,vU));");
    }
  }
  /** The light on the board. */
  stones(of: Glows, after?: (floors: number, columns: number) => number) {
    this.#floor.set(of, after);
  }
  windows(of: Glows, after?: (floors: number, columns: number) => number) {
    this.#house.set(of, after);
  }
  /** Lines around rectangles of the house. Five at the most. */
  rounds(all: readonly Round[]) {
    this.#show = all;
    all.forEach(({ floors, columns, hue }, i) => {
      const o = this.#rounds.value[i];
      o?.set(floors, columns, 0, o.w);
      this.#hues.value[i]?.set(...hue);
    });
  }
  /** The numbers of the floors and the columns that are bright. */
  say(floors: number, columns: number) {
    this.#said.value.set(floors, columns);
  }
  /** Whether every stone says its number, or only those along the edges. */
  tell(all: boolean) {
    this.#tell = all ? 1 : 0;
  }
  step(dt: number) {
    const k = this.#calm ? 1 : 1 - Math.exp(-dt * 7);
    this.#told.value += (this.#tell - this.#told.value) * k;
    this.#rounds.value.forEach((o, i) => {
      o.w += ((i < this.#show.length ? 1 : 0) - o.w) * k;
    });
    this.#floor.step(dt, this.#calm);
    this.#house.step(dt, this.#calm);
  }
  /** Where the power goes that lights a rectangle. */
  middle(floors: number, columns: number) {
    return window((floors + 1) / 2, (columns + 1) / 2);
  }
  /**
   * What the camera sees of it. It goes along with the player. Upright all of the house is in the picture, with the
   * numbers at its edges. Sideways there is no room for that: there it stays close behind the player, and sees the board
   * and the windows over it. `mid`: the middle of the ways to know it, while they lie on the ground.
   */
  shot(x: number, z: number, upright: boolean, mid?: number): Shot {
    /** Looks at the house from there, with the player so far under the middle of the picture, from 0 to 1. */
    const over = (x: number, high: number, back: number, fov: number, low: number, aside = x): Shot => {
      const look = Math.atan(low * Math.tan((fov * Math.PI) / 360)) - Math.atan(high / back);
      const far = z + back - HOUSE;
      return { from: [x, high, z + back], to: [aside, high + Math.tan(look) * far, HOUSE], fov };
    };
    // The ways lie right there: near them one sees all of their words, whoever walks, and the lowest floors.
    if (mid !== undefined)
      return upright
        ? over(mid, 6.6, Math.min(12.5, 15 - z), 78, 0.5, mid * 0.5)
        : over(x * 0.7 + mid * 0.3, 3, 6.2, 66, 0.42);
    // The further the floors go up, the further away one has to stand to see them.
    if (!upright) return over(x * 0.9, 4.2, 6.4 + Math.max(0, z + 0.5) * 0.9, 72, 0.86, x * 0.5);
    // The numbers over the windows are always as high in the picture, so the words of the task come under them.
    const near = 15.6 + Math.min(3.4, Math.max(-8.5, z)) * 0.42;
    const [fov, high, back] = [78, 6.6, near - HOUSE];
    const down = Math.atan(0.862 * Math.tan((fov * Math.PI) / 360));
    const look = Math.tan(Math.atan((TOP - high) / back) - down) * back;
    return { from: [x * 0.2, high, near], to: [x * 0.1, high + look, HOUSE], fov };
  }
  dispose() {
    this.#floor.dispose();
    this.#house.dispose();
  }
}
