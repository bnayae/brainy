import * as T from "three";
import { Pictures } from "../../street/place/place";
import { type Country, isIn, type LonLat, loadEarth } from "../globe/earth";
import type { Shot, Stage } from "../live";
import { Around } from "./around";
import { Mark } from "./choices";
import { Craft } from "./craft";
import { carry, fromGround, LINES } from "./grounds";
import { sign } from "./paint";
import type { Plain } from "./plain";
import type { Takes } from "./play";
import { flat, Many } from "./things";

/** The map lies before the board of the flights, and is turned as the board is. */
const GROUND = [-5.8, 9.8, 0.32] as const;
/** The board, as the place of the map sees it: its middle, and how far behind the map its face is. */
const BOARD = { x: 0.5, z: -4.44 };
const files = {
  map: new URL("../../../assets/town/globe/map.avif", import.meta.url).href,
  lands: new URL("../../../assets/town/globe/lands.bin", import.meta.url).href,
};
/** So many degrees are seen from side to side, and from here to there from south to north. */
const SPAN = 240;
const [SOUTH, NORTH] = [-56, 80] as const;
/** How wide the map is, in metres. A degree is as long to both sides. */
const WIDE = 6.5;
const DEGREE = WIDE / SPAN;
const DEEP = (NORTH - SOUTH) * DEGREE;
/** It leans as a drawing table does, or whoever stands before it sees only a strip of it. Its near edge is so high. */
const LEANS = (38 * Math.PI) / 180;
const UP = 0.34;
/** A point of the table: so far up along it, and so far over it. */
const onTable = (up: number, over = 0) =>
  [
    UP + up * Math.sin(LEANS) + over * Math.cos(LEANS),
    FOOT - up * Math.cos(LEANS) + over * Math.sin(LEANS),
  ] as const;
/** How far before the map the circles lie. */
const NEAR = 1.3;
/** Where its near edge is. */
const FOOT = 1.5;
/** The sign of the tropic stands where the map lies, so it goes over to the other side of the way, on its own line. */
export const hoursTakes: Takes = { "lat-sign-23": () => true };

/** A place that is named on the map: a country on the line, or a city. */
interface Said {
  text: string;
  at: LonLat;
}
export interface HoursLook {
  /** The longitude in the middle of the map, and the one that the sun stands over. */
  mid: number;
  noon: number;
  /** What the sun says on the line that is known. */
  known: { lon: number; says: string } | null;
  /** The line that somebody stands on, or chose, and what is known of it. */
  line: { lon: number; says: string; right: boolean | null } | null;
  /** What the board shows: five signs, such as "18:00". Null: the name of the street. */
  board: string | null;
  cities: readonly Said[];
  /** The hour of the sky, in hours. Null: the one of the line that one stands on. */
  sky: number | null;
}
/** All that the board can show. The name of the street is there too. */
const SIGNS = "0123456789: ארצות";
const NAME = "תוצרא";
const GLYPH = 128;
const FLAPS = 5;
/** The clocks of the board: how many hours each city is before Greenwich in winter, from the left. */
const CLOCKS = [9, -5, 0, 2];

/** What time it is everywhere: a map with the sun over one line of it, night on its far side, and a board that tells the hour. */
export class HoursMap {
  readonly craft: Craft;
  /** An open plain, and its sky at the hour of the line that one stands on. */
  readonly around: Around<Plain>;
  readonly #moved: Many;
  readonly #off = new AbortController();
  readonly #u = {
    map: { value: null as T.Texture | null },
    lit: { value: null as T.Texture | null },
    mid: { value: 0 },
    noon: { value: 0 },
    pick: { value: 0 },
    hue: { value: new T.Vector3(1, 0.72, 0.28) },
    known: { value: 0 },
    /** How much of each is seen: the map itself, the line that was picked, its countries, and the line that is known. */
    much: { value: new T.Vector4(0, 0, 0, 0) },
  };
  readonly #sheet: T.Mesh;
  readonly #c: CanvasRenderingContext2D | null;
  readonly #lit: T.CanvasTexture;
  readonly #names: Mark[];
  readonly #says: { known: Mark; line: Mark };
  readonly #flaps: T.InstancedMesh;
  readonly #turns: T.InstancedBufferAttribute;
  /** What each flap showed, what it shows now, and how far it has turned. */
  readonly #shown = Array.from({ length: FLAPS }, (_, i) => ({ was: at(NAME[i]), now: at(NAME[i]), k: 1 }));
  readonly #hands: { c: CanvasRenderingContext2D | null; map: T.CanvasTexture };
  #utc = -1;
  #earth: readonly Country[] = [];
  #look: HoursLook | null = null;
  #goal = { mid: 0, noon: 0, pick: 0, line: 0, known: 0 };
  #there = 0;
  #mask = "";
  readonly #calm: boolean;

  constructor(stage: Stage, color: string) {
    const craft = new Craft(stage, ...GROUND);
    this.craft = craft;
    this.around = new Around(stage, GROUND, () => import("./plain").then((m) => m.Plain));
    this.#moved = Many.of(stage, "lat-sign-23", 1);
    this.#moved.put(0, LINES.tropic.to);
    carry(stage.data.walk, LINES.tropic);
    stage.scene.scene.add(this.#moved.mesh);
    this.#calm = stage.calm;
    const own = new T.Color(color);
    this.#u.hue.value.set(own.r, own.g, own.b);

    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [1024, Math.round((1024 * DEEP) / WIDE)];
    this.#c = canvas.getContext("2d");
    this.#lit = craft.own(new T.CanvasTexture(canvas));
    this.#lit.colorSpace = T.NoColorSpace;
    this.#u.lit.value = this.#lit;
    const paint = craft.own(stage.scene.painted(undefined));
    Object.assign(paint.uniforms, this.#u);
    paint.fragmentShader = paint.fragmentShader
      .replace("void main(){", `${CHART}void main(){`)
      .replace("vec4 t=texture2D(map,vU);", "vec4 t=vec4(chart(vU),1.);");
    const shape = new T.PlaneGeometry(WIDE + 0.24, DEEP + 0.24).rotateX(-Math.PI / 2);
    // Its frame is outside of it, so that a degree stays a degree.
    const uv = shape.getAttribute("uv");
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * (1 + 0.24 / WIDE), 0.5 + (uv.getY(i) - 0.5) * (1 + 0.24 / DEEP));
    const [y, z] = onTable(DEEP / 2, 0.07);
    this.#sheet = craft.add(craft.mesh(shape, paint), 0, y, z);
    this.#sheet.rotation.x = LEANS;
    this.#table();
    this.#sheet.visible = false;

    const glyphs = drawn([SIGNS.length * GLYPH, Math.round(GLYPH * 1.29)], (c, w, h) => {
      [...SIGNS].forEach((s, i) => void flap(c, s, (i * w) / SIGNS.length, w / SIGNS.length, h));
    });
    craft.own(glyphs);
    const plane = flat(1.38, 1.78);
    this.#turns = new T.InstancedBufferAttribute(new Float32Array(FLAPS * 3), 3);
    plane.setAttribute("turn", this.#turns);
    const board = craft.own(stage.scene.painted(glyphs));
    board.vertexShader = board.vertexShader
      .replace("void main(){", "attribute vec3 turn;varying vec3 vT;void main(){vT=turn;")
      .replace("modelMatrix*vec4(position,1.)", "modelMatrix*instanceMatrix*vec4(position,1.)");
    board.fragmentShader = board.fragmentShader
      .replace("void main(){", `varying vec3 vT;${FLIP}void main(){`)
      .replace("vec4 t=texture2D(map,vU);", "vec4 t=vec4(flip(vU),1.);");
    this.#flaps = craft.own(new T.InstancedMesh(plane, board, FLAPS));
    craft.own(plane);
    this.#flaps.frustumCulled = false;
    const m = new T.Matrix4();
    for (let i = 0; i < FLAPS; i++) this.#flaps.setMatrixAt(i, m.makeTranslation((i - 2) * 1.493, 0, 0));
    craft.add(this.#flaps, BOARD.x, 5.12, BOARD.z + 0.03);
    this.around.leaves.push(this.#flaps);
    this.#turn();

    const hands = document.createElement("canvas");
    [hands.width, hands.height] = [512, 128];
    const map = craft.own(new T.CanvasTexture(hands));
    map.colorSpace = T.NoColorSpace;
    this.#hands = { c: hands.getContext("2d"), map };
    const faces = craft.own(stage.scene.painted(map, { holes: true }));
    for (let i = 0; i < CLOCKS.length; i++) {
      const disc = flat(1, 1);
      const to = disc.getAttribute("uv");
      for (let k = 0; k < to.count; k++) to.setX(k, (to.getX(k) + i) / CLOCKS.length);
      this.around.leaves.push(
        craft.add(craft.mesh(disc, faces), BOARD.x + (i - 1.5) * 2.227, 3.225, BOARD.z + 0.03),
      );
    }
    this.#clocks(10);

    const words = (high: number) => new Mark("", [0, 0, 0], high);
    this.#names = Array.from({ length: 3 }, () => words(0.62));
    this.#says = { known: words(0.74), line: words(0.82) };
    for (const { mesh } of this.#marks) {
      for (const w of [mesh.material].flat()) w.depthTest = false;
      mesh.renderOrder = 8;
      stage.scene.scene.add(mesh);
      stage.scene.glows.push(mesh);
    }
    void this.#load();
  }
  /** Wood under the map, and the legs it stands on. */
  #table() {
    const { craft } = this;
    const wood = craft.painted(256, 64, (c, w, h) => {
      c.fillStyle = "#8a5a38";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "rgb(60 34 22 / 0.45)";
      c.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        c.beginPath();
        c.moveTo(0, i * 8 + 2);
        c.bezierCurveTo(w * 0.3, i * 8 - 4, w * 0.6, i * 8 + 9, w, i * 8 + 1);
        c.stroke();
      }
    });
    const [y, z] = onTable(DEEP / 2);
    const slab = craft.add(craft.mesh(new T.BoxGeometry(WIDE + 0.24, 0.12, DEEP + 0.24), wood), 0, y, z);
    slab.rotation.x = LEANS;
    for (const x of [-1, 1])
      for (const up of [0.25, DEEP - 0.3]) {
        const [top, at] = onTable(up, -0.05);
        craft.add(craft.mesh(new T.BoxGeometry(0.16, top, 0.16), wood), x * (WIDE / 2 - 0.25), top / 2, at);
      }
    const [, back] = onTable(DEEP);
    craft.solid(0, (FOOT + back) / 2, WIDE + 0.3, FOOT - back + 0.3);
  }
  get #marks() {
    return [...this.#names, this.#says.known, this.#says.line];
  }
  async #load() {
    const pictures = new Pictures(this.#off.signal);
    try {
      const [earth, map] = await Promise.all([
        loadEarth(files.lands, this.#off.signal),
        pictures.get(files.map, 2048, undefined, T.NoColorSpace),
      ]);
      if (this.#off.signal.aborted) return map.dispose();
      map.wrapS = T.RepeatWrapping;
      map.anisotropy = 8;
      this.#u.map.value = this.craft.own(map);
      this.#earth = earth.countries;
      this.#sheet.visible = true;
      this.#mask = "";
    } catch {
      // Without the map the street is as it was, and it comes the next time.
    }
  }
  /** Before the map, where one stands at a longitude. */
  spot(lon: number, mid: number): [x: number, z: number] {
    return this.craft.spot((lon - mid) * DEGREE, FOOT + NEAR);
  }
  /** A place on the map itself. */
  #on([lon, lat]: LonLat, mid: number): [x: number, y: number, z: number] {
    const [y, z] = onTable((lat - SOUTH) * DEGREE, 0.16);
    return this.craft.out([(near(lon, mid) - mid) * DEGREE, y, z]);
  }
  show(look: HoursLook) {
    this.#look = look;
    const { mid, noon, known, line, board, cities } = look;
    const g = this.#goal;
    // The shortest way round, so that the sun never runs over all of the earth.
    g.mid = near(mid, g.mid);
    g.noon = near(noon, g.noon);
    if (line) {
      if (!g.line) this.#u.pick.value = line.lon;
      g.pick = line.lon;
    }
    g.line = line ? 1 : 0;
    g.known = known ? 1 : 0;
    if (known) this.#u.known.value = known.lon;
    const text = board === null ? NAME : board.padStart(FLAPS);
    this.#shown.forEach((f, i) => {
      const to = at(text[i]);
      if (to === f.now) return;
      f.was = f.now;
      f.now = to;
      f.k = this.#calm ? 1 : -i * 0.16;
    });
    // Where two hours would lie on each other, one of them is higher.
    const close = !!known && !!line?.says && Math.abs(near(line.lon, known.lon) - known.lon) < 42;
    const over = (m: Mark, lon: number, says: string, up = 0) => {
      m.write(says);
      m.move(this.#on([lon, NORTH + 9 + up], mid));
    };
    if (known) over(this.#says.known, known.lon, known.says);
    if (line) over(this.#says.line, line.lon, line.says, close ? 13 : 0);
    this.#land(line?.lon ?? null, cities);
    // At Greenwich it is this late, and so the clocks of the board are right too.
    this.#clocks(12 - noon / 15);
  }
  /** What the line goes through is lit on the map, and says its name. */
  #land(lon: number | null, cities: readonly Said[]) {
    const mid = this.#look?.mid ?? 0;
    const key = JSON.stringify([lon, mid, cities, this.#earth.length]);
    if (key === this.#mask) return;
    this.#mask = key;
    const along = lon === null || cities.length ? [] : this.#along(lon);
    const said = cities.length ? cities : along.slice(0, this.#names.length).map(({ says }) => says);
    this.#names.forEach((m, i) => {
      const one = said[i];
      m.write(one?.text ?? "");
      if (one) m.move(this.#on(one.at, mid));
    });
    const c = this.#c;
    if (!c) return;
    const { width: w, height: h } = c.canvas;
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff";
    for (const { country } of along)
      for (const turn of [-360, 0, 360]) {
        c.beginPath();
        for (const ring of country.rings) {
          ring.forEach(([a, b], i) => {
            c[i ? "lineTo" : "moveTo"](
              ((a + turn - mid) / SPAN + 0.5) * w,
              (1 - (b - SOUTH) / (NORTH - SOUTH)) * h,
            );
          });
          c.closePath();
        }
        c.fill("evenodd");
      }
    this.#lit.needsUpdate = true;
  }
  /** The countries that a line really goes through, the longest way first, and where on it each of them is. */
  #along(lon: number): { country: Country; says: Said }[] {
    const all: { country: Country; long: number; says: Said }[] = [];
    for (const country of this.#earth) {
      let [long, from, best, middle] = [0, 0, 0, 0];
      for (let lat = SOUTH + 2; lat < NORTH - 8; lat += 0.5) {
        if (isIn(country, [lon, lat])) {
          if (!long) from = lat;
          long += 0.5;
          if (long > best) [best, middle] = [long, (from + lat) / 2];
        } else long = 0;
      }
      if (best > 1) all.push({ country, long: best, says: { text: country.name, at: [lon, middle] } });
    }
    const kept: typeof all = [];
    // Two names never lie on each other.
    for (const a of all.sort((x, y) => y.long - x.long))
      if (kept.every((b) => Math.abs(b.says.at[1] - a.says.at[1]) > 18)) kept.push(a);
    return kept;
  }
  #turn() {
    this.#shown.forEach(({ was, now, k }, i) => void this.#turns.setXYZ(i, was, now, Math.max(0, k)));
    this.#turns.needsUpdate = true;
  }
  #clocks(utc: number) {
    const { c, map } = this.#hands;
    if (utc === this.#utc || !c) return;
    this.#utc = utc;
    c.clearRect(0, 0, 512, 128);
    CLOCKS.forEach((ahead, i) => void clock(c, i * 128 + 64, 64, utc + ahead));
    map.needsUpdate = true;
  }
  /** `me`: where the player is, at it or not. */
  step(dt: number, cam: T.Camera, on: boolean, me?: readonly [x: number, z: number]) {
    this.craft.step(dt, cam, on);
    const look = this.#look;
    const plain = this.around.now;
    if (look && me && plain) {
      // Whoever walks along the map walks through the hours. Where that is the question, the sky waits for the answer.
      const [aside] = fromGround(GROUND, ...me);
      const lon = look.mid + Math.max(-SPAN / 2, Math.min(SPAN / 2, aside / DEGREE));
      plain.hour = look.sky ?? 12 + (lon - look.noon) / 15;
    }
    this.around.step(dt, on, cam as T.PerspectiveCamera, me);
    this.#moved.step(dt);
    const { much, mid, noon, pick } = this.#u;
    const g = this.#goal;
    const k = (fast: number) => (this.#calm ? 1 : 1 - Math.exp(-dt * fast));
    mid.value += (g.mid - mid.value) * k(3.2);
    noon.value += (g.noon - noon.value) * k(2.4);
    pick.value += (g.pick - pick.value) * k(9);
    // On the way from one line to the next, nothing but the line is lit.
    const still = Math.abs(g.pick - pick.value) < 0.6 && Math.abs(g.mid - mid.value) < 0.6 ? 1 : 0;
    much.value.set(
      1,
      much.value.y + (g.line - much.value.y) * k(8),
      much.value.z + (g.line * still - much.value.z) * k(6),
      much.value.w + (g.known - much.value.w) * k(8),
    );
    this.#there += ((on ? 1 : 0) - this.#there) * k(on ? 2.5 : 7);
    const eye = cam as T.PerspectiveCamera;
    const names = this.#look?.cities.length ? 1 : much.value.z;
    for (const m of this.#names) m.step(this.#there * names, eye);
    this.#says.known.step(this.#there * much.value.w, eye);
    this.#says.line.step(this.#there * much.value.y * (this.#look?.line?.says ? 1 : 0), eye);
    let turns = false;
    for (const f of this.#shown) {
      if (f.k >= 1) continue;
      f.k = Math.min(1, f.k + dt * 3.4);
      turns = true;
    }
    if (turns) this.#turn();
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 5.7, 16.2], [0, 2.95, 0], 62)
      : this.craft.shot([0, 4.3, 14], [0, 2.75, 0], 46);
  }
  dispose() {
    this.#off.abort();
    this.around.dispose();
    for (const m of this.#marks) m.dispose();
    this.#moved.dispose();
    this.craft.dispose();
  }
}
/** The circle that calls one in, and the middle of the map. */
export const HOURS = { ground: GROUND, line: FOOT + NEAR } as const;

/** The same longitude, counted so that it is near another one. */
const near = (lon: number, to: number) => lon - Math.round((lon - to) / 360) * 360;
const at = (glyph = " ") => Math.max(0, SIGNS.indexOf(glyph));

/** A picture of the map: the painted earth, night where the sun isn't, and the lines. */
const CHART = `uniform sampler2D lit;uniform float mid,noon,pick,known;uniform vec3 hue;uniform vec4 much;
float bar(float a,float w){float d=abs(a),f=fwidth(a)*.7;return 1.-smoothstep(w-f,w+f,d);}
float off(float a){return mod(a+180.,360.)-180.;}
vec3 chart(vec2 u){
vec2 e=min(u,1.-u)*vec2(${WIDE.toFixed(2)},${DEEP.toFixed(2)});float edge=min(e.x,e.y);
float lon=mid+(u.x-.5)*${SPAN}.,lat=mix(${SOUTH}.,${NORTH}.,u.y);
vec3 c=texture2D(map,vec2(lon/360.+.5,lat/180.+.5)).rgb;
float on=texture2D(lit,u).r*much.z;
c=mix(c,mix(c,hue,.55)*1.25,on*.75);
float every=off(lon-noon),h=mod(lon+7.5,15.)-7.5,q=mod(lon+22.5,45.)-22.5;
c=mix(c,vec3(1.),bar(h,.22)*.16+bar(q,.3)*.3);
float sun=cos(radians(every)),dark=smoothstep(.10,-.22,sun),glow=smoothstep(.3,.02,abs(sun-.03))*.34;
c=mix(c,c*vec3(1.16,.78,.5),glow);
c=mix(c,c*vec3(.2,.25,.46)+vec3(.012,.02,.06),dark*.93);
c=mix(c,mix(c,hue,.5),on*dark*.3);
float day=abs(every);
c+=vec3(1.,.8,.34)*(exp(-day*day/18.)*.16);
c=mix(c,vec3(1.,.86,.42),bar(every,.55)*.9);
vec2 s=vec2(every,lat+2.);float r=length(s),ray=step(.45,cos(atan(s.y,s.x)*8.));
c+=vec3(1.,.72,.2)*exp(-max(0.,r-6.)*.16)*.5;
c=mix(c,vec3(1.,.9,.5),max(1.-smoothstep(5.6,6.2,r),ray*smoothstep(7.4,7.9,r)*(1.-smoothstep(10.2,10.8,r))));
float p=off(lon-pick);
c+=hue*exp(-p*p/14.)*.5*much.y;c=mix(c,mix(hue,vec3(1.),.45),bar(p,.75)*much.y);
float w=off(lon-known);c=mix(c,vec3(1.,.97,.9),bar(w,.5)*much.w*.9);
vec3 wood=mix(vec3(.42,.26,.16),vec3(.58,.38,.23),.5+.5*sin(u.x*90.+sin(u.y*40.)*2.));
c=mix(c,vec3(.95,.9,.78),1.-smoothstep(.05,.06,edge));
c=mix(c,vec3(.2,.13,.18),1.-smoothstep(.018,.026,edge));
return edge<0.?mix(wood,vec3(.2,.13,.18),1.-smoothstep(-.12,-.1,edge)):c;}`;

/** A flap that falls over: its upper half comes down, and what is behind it was there already. */
const FLIP = `vec3 flap(float i,vec2 u){return texture2D(map,vec2((i+u.x)/${SIGNS.length}.,u.y)).rgb;}
vec3 flip(vec2 u){float k=vT.z,y=u.y-.5,c=abs(cos(k*3.14159));
if(k>=1.)return flap(vT.y,u);
if(y>0.)return k<.5&&y<.5*c?flap(vT.x,vec2(u.x,.5+y/c))*(.5+.5*c):flap(vT.y,u);
return k>.5&&-y<.5*c?flap(vT.y,vec2(u.x,.5+y/c))*(.5+.5*c):flap(vT.x,u);}`;

function drawn(
  [wide, high]: [number, number],
  draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [wide, high];
  const c = canvas.getContext("2d");
  if (c) draw(c, wide, high);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.NoColorSpace;
  map.anisotropy = 4;
  return map;
}
/** As the flaps of the board are painted. */
function flap(c: CanvasRenderingContext2D, text: string, x: number, w: number, h: number) {
  c.save();
  c.translate(x, 0);
  c.fillStyle = "#1a1512";
  c.fillRect(0, 0, w, h);
  const half = (y: number, from: string, to: string) => {
    const g = c.createLinearGradient(0, y, 0, y + h / 2);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(5, y + 3, w - 10, h / 2 - 5, 7);
    c.fill();
    c.strokeStyle = "rgb(122 100 80 / 0.5)";
    c.lineWidth = 1.5;
    c.stroke();
  };
  half(0, "#3b332c", "#2f2823");
  half(h / 2, "#2b2520", "#37302a");
  c.fillStyle = "#f0d595";
  c.font = `800 ${h * 0.6}px ${sign.font}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, w / 2, h * 0.53);
  c.fillStyle = "#120e0c";
  c.fillRect(0, h / 2 - 1.5, w, 3);
  for (const k of [0, w - 7]) {
    c.fillStyle = "#5b4d40";
    c.fillRect(k, h / 2 - 9, 7, 18);
  }
  c.restore();
}
function clock(c: CanvasRenderingContext2D, x: number, y: number, hour: number) {
  c.save();
  c.translate(x, y);
  c.fillStyle = "#3a2c20";
  c.beginPath();
  c.arc(0, 0, 61, 0, 7);
  c.fill();
  c.fillStyle = "#f5edda";
  c.beginPath();
  c.arc(0, 0, 55, 0, 7);
  c.fill();
  c.lineCap = "round";
  const hand = (turn: number, from: number, to: number, wide: number, color: string) => {
    const a = turn * Math.PI * 2 - Math.PI / 2;
    c.strokeStyle = color;
    c.lineWidth = wide;
    c.beginPath();
    c.moveTo(Math.cos(a) * from, Math.sin(a) * from);
    c.lineTo(Math.cos(a) * to, Math.sin(a) * to);
    c.stroke();
  };
  for (let i = 0; i < 12; i++) hand(i / 12, 44, 49, i % 3 ? 3 : 5, "#4a3a2c");
  hand(hour / 12, 0, 27, 8, "#1d1714");
  hand(hour, 0, 42, 5, "#b3402f");
  c.restore();
}
