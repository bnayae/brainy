import * as T from "three";
import { Board } from "../../yard/signs";
import type { Shot, Stage } from "../live";
import { Mark } from "./choices";
import { Craft, INK } from "./craft";
import { type Hue, sign } from "./paint";
import { bright, drawn } from "./things";

/** In the water before the ring of the fountain. z comes nearer. */
const GROUND = [0, 1, 0] as const;
const CALLS = 7.9;
const PADS = 5.25;
const NEXT = 1.68;
const MOST = 10;
/** More than these have no room for words on them. */
const FEW = 6;
/** The water, the edge of the pool before it, and how high the highest jet goes. */
const WATER = 0.68;
const EDGE = 0.95;
const TALL = 4.1;
/** From the first jet to the last one. */
const WIDE = 5.8;
/** So long a jet needs to get where it goes, and so long after the one before it the next one begins. */
const RISES = 0.9;
const PACE = { once: 0, quick: 0.2, slow: 1.3 } as const;
/** What a jet is higher than the one before it. */
const MORE: Hue = [1, 0.8, 0.34];
const HUES: Readonly<Record<Jet["hue"], Hue>> = {
  water: [0.36, 0.78, 1],
  right: [0.3, 0.92, 0.52],
  off: [1, 0.45, 0.34],
};

export interface Jet {
  /** In the numbers of the row. Null: one is asked for it, and only its outline stands there. */
  high: number | null;
  /** What is written over it. */
  says: string | null;
  hue: "water" | "right" | "off";
}
export interface JetsLook {
  /** Another name is another task, and the water rises anew. */
  name: string;
  jets: readonly Jet[];
  /** The highest number that may come, so that nothing changes its size meanwhile. */
  most: number;
  /** A line of light over all the heads. */
  line: boolean;
  /** Where the line would go on to, when what was chosen for the last one isn't there. */
  goes: number | null;
  /** Which one it is, written before each of them. */
  counts: boolean;
  /** How far it is from one to the next. Where it goes up it is seen on the jet itself, also when nothing is written. */
  jumps: readonly (string | null)[];
  /** They rise together, one soon after the other, or slowly, so that one sees each of them come. */
  pace: keyof typeof PACE;
}

/** One jet: a column of water, a little narrower where it is high, whose stripes run up. */
const VERT = `attribute vec4 hue,more;attribute float high;varying vec2 vU;varying vec3 vN,vE,vH;varying vec4 vM;varying float vG,vY;uniform float time,wide;
void main(){vU=uv;vH=hue.rgb;vM=more;vG=hue.a;vec3 p=position;float y=p.y*high;vY=y;float r=wide*mix(1.18,.82,p.y);
r*=1.+.05*sin(y*7.-time*9.+instanceMatrix[3].x*5.)*(1.-vG);p=vec3(p.x*r,y,p.z*r);
vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vN=normalize(vec3(normal.x,0.,normal.z));vE=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `varying vec2 vU;varying vec3 vN,vE,vH;varying vec4 vM;varying float vG,vY;uniform float time;
float hash(float n){return fract(sin(n*91.7)*4373.1);}
void main(){vec3 e=normalize(vec3(vE.x,0.,vE.z));float face=dot(normalize(vN),e);
if(vG>.5)discard;
float way=vU.x*14.,lane=floor(way),in_=abs(fract(way)-.5)*2.;
float run=vY*(.9+.5*hash(lane))-time*(3.2+1.6*hash(lane+3.))+hash(lane+7.)*9.;
float stripe=smoothstep(.25,.5,fract(run*.55))*smoothstep(.98,.72,fract(run*.55))*smoothstep(.95,.35,in_);
vec3 h=mix(vH,vM.rgb,smoothstep(-.01,.01,vY-vM.a));vec3 c=h*mix(.62,1.,smoothstep(.1,.75,face));c=mix(c,mix(h,vec3(1.),.45),smoothstep(.55,.95,face)*.75);c=mix(c,vec3(1.),stripe*.72);
c=mix(c,vec3(.13,.12,.3),smoothstep(.03,.015,abs(vY-vM.a)));c=mix(vec3(.13,.12,.3),c,smoothstep(.16,.24,face));gl_FragColor=vec4(c,.96);}`;

/** Jets of water in a row, each of them as high as its number. */
export class JetsRow {
  readonly craft: Craft;
  readonly #calm: boolean;
  readonly #columns: T.InstancedMesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #high: T.InstancedBufferAttribute;
  readonly #hue: T.InstancedBufferAttribute;
  /** The colour of what is added, and from which height on. */
  readonly #more: T.InstancedBufferAttribute;
  readonly #foam: T.InstancedMesh;
  readonly #says: Mark[];
  /** How far it goes down, before the edge, and how far up, on the water that was added. */
  readonly #jumps: Mark[];
  readonly #adds: Board;
  readonly #added: T.InstancedMesh;
  readonly #line: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  readonly #last: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  /** How high each of them is, where it began, and where it goes. */
  readonly #now = new Array<number>(MOST).fill(0);
  readonly #from = new Array<number>(MOST).fill(0);
  readonly #to = new Array<number>(MOST).fill(0);
  /** When each of them begins, and when the last one is there. */
  readonly #after = new Array<number>(MOST).fill(0);
  #ends = 0;
  /** Where a jet is asked for. */
  readonly #ghost: Board;
  /** Which one each of them is, all on one strip. */
  readonly #counts: Board;
  readonly #stage: Stage;
  #look: JetsLook | null = null;
  #time = 0;
  #since = 99;
  #there = 0;
  #lined = "";

  constructor(stage: Stage) {
    this.#calm = stage.calm;
    this.#stage = stage;
    const craft = new Craft(stage, ...GROUND);
    this.craft = craft;
    const column = craft.own(new T.CylinderGeometry(1, 1, 1, 20, 24, true).translate(0, 0.5, 0));
    this.#high = new T.InstancedBufferAttribute(new Float32Array(MOST), 1);
    this.#hue = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    column.setAttribute("high", this.#high);
    column.setAttribute("hue", this.#hue);
    this.#more = new T.InstancedBufferAttribute(new Float32Array(MOST * 4).fill(99), 4);
    column.setAttribute("more", this.#more);
    const paint = craft.own(
      new T.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { time: { value: 0 }, wide: { value: 0.26 } },
        transparent: true,
      }),
    );
    this.#columns = craft.own(new T.InstancedMesh(column, paint, MOST));
    this.#columns.frustumCulled = false;
    this.#columns.renderOrder = 3;
    craft.add(this.#columns);
    // Where it turns and falls back there are white drops, and where it comes out of the water there is foam. Both are on one
    // sheet, one over the other, so that all of it is drawn in one go: first the feet, then the heads.
    const [w, h] = [160, 110];
    const sheet = craft.own(
      drawn(w, h * 2, (c) => {
        c.fillStyle = "#ffffff";
        c.strokeStyle = "#2a2250";
        c.lineWidth = 5;
        const drops = [
          [0.5, 0.5, 0.17],
          [0.35, 0.62, 0.13],
          [0.65, 0.62, 0.13],
          [0.43, 0.34, 0.08],
          [0.6, 0.3, 0.07],
          [0.2, 0.5, 0.055],
          [0.8, 0.48, 0.055],
          [0.12, 0.76, 0.045],
          [0.89, 0.74, 0.045],
          [0.3, 0.2, 0.04],
          [0.72, 0.14, 0.04],
        ] as const;
        for (const pass of [0, 1])
          for (const [x, y, r] of drops) {
            c.beginPath();
            c.arc(x * w, y * h, r * w * 0.8, 0, 7);
            pass ? c.fill() : c.stroke();
          }
        for (let i = 0; i < 15; i++) {
          const x = (i + 0.5) / 15;
          const arch = Math.sin(x * Math.PI);
          c.beginPath();
          c.arc(x * w, h * 1.5 + 10 - 12 * arch, 8 + 7 * Math.sin(x * Math.PI + (i % 3) * 0.3), 0, 7);
          c.fill();
        }
      }),
    );
    const foam = craft.own(new T.PlaneGeometry(1, h / w));
    foam.setAttribute(
      "lower",
      new T.InstancedBufferAttribute(
        Float32Array.from({ length: MOST * 2 }, (_, i) => (i < MOST ? 0 : 0.5)),
        1,
      ),
    );
    const white = craft.own(bright(sheet));
    white.vertexShader = `attribute float lower;${white.vertexShader
      .replace("vU=uv;", "vU=vec2(uv.x,uv.y*.5+lower);")
      .replace("modelMatrix*", "modelMatrix*instanceMatrix*")}`;
    this.#foam = craft.own(new T.InstancedMesh(foam, white, MOST * 2));
    this.#foam.frustumCulled = false;
    this.#foam.renderOrder = 5;
    craft.add(this.#foam);
    this.#ghost = craft.own(new Board(96, 480, 4));
    this.#ghost.mesh.visible = false;
    craft.add(this.#ghost.mesh);
    this.#counts = craft.own(new Board(960, 96, 8));
    this.#counts.mesh.visible = false;
    this.#counts.mesh.material.depthTest = false;
    craft.add(this.#counts.mesh, 0, EDGE + 0.02, 1.1);
    this.#counts.mesh.scale.setScalar(((WIDE * 10) / 9) * 0.1);
    const mark = (high: number) => {
      const m = new Mark("", [0, 0, 0], high);
      for (const o of [m.mesh.material].flat()) o.depthTest = false;
      m.mesh.renderOrder = 9;
      stage.scene.scene.add(m.mesh);
      stage.scene.glows.push(m.mesh);
      return m;
    };
    this.#says = Array.from({ length: MOST }, () => mark(0.72));
    this.#jumps = Array.from({ length: FEW - 1 }, () => mark(0.68));
    // All of these are on one sheet, one over the other, and drawn in one go.
    this.#adds = craft.own(new Board(132, 84 * (FEW - 1), 10));
    const add = craft.own(new T.PlaneGeometry(132 / 84, 1));
    add.setAttribute(
      "row",
      new T.InstancedBufferAttribute(
        Float32Array.from({ length: FEW - 1 }, (_, i) => FEW - 2 - i),
        1,
      ),
    );
    this.#added = craft.own(
      new T.InstancedMesh(
        add,
        craft.own(
          new T.ShaderMaterial({
            vertexShader: `attribute float row;varying vec2 vU;void main(){vU=vec2(uv.x,(uv.y+row)/${FEW - 1}.);gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}`,
            fragmentShader:
              "varying vec2 vU;uniform sampler2D map;void main(){gl_FragColor=texture2D(map,vU);if(gl_FragColor.a<.02)discard;}",
            uniforms: { map: { value: this.#adds.mesh.material.map } },
            transparent: true,
            depthWrite: false,
            depthTest: false,
          }),
        ),
        FEW - 1,
      ),
    );
    this.#added.frustumCulled = false;
    this.#added.renderOrder = 10;
    craft.add(this.#added);
    const dashes = craft.own(
      drawn(64, 8, (c, w, h) => {
        c.fillStyle = "#ffffff";
        c.fillRect(0, 0, w * 0.64, h);
      }),
    );
    dashes.wrapS = T.RepeatWrapping;
    const line = (color: string) => {
      const m = new T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>(
        new T.BufferGeometry(),
        craft.plain(color, 0.98, { map: dashes, alphaTest: 0.4, depthTest: false }),
      );
      m.renderOrder = 6;
      m.frustumCulled = false;
      m.visible = false;
      return craft.add(m);
    };
    this.#line = line("#ffdf7a");
    this.#last = line("#ff8a72");
  }
  #x(i: number, many: number) {
    return (i / (many - 1) - 0.5) * WIDE;
  }
  show(look: JetsLook) {
    const begins = this.#look?.name !== look.name;
    this.#look = look;
    const many = look.jets.length;
    this.#columns.material.uniforms.wide = { value: many > FEW ? 0.17 : 0.31 };

    this.#columns.count = many;
    let goes = 0;
    look.jets.forEach(({ high, hue, says }, i) => {
      const to = ((high ?? look.most) / look.most) * TALL;
      const ghost = high === null;
      const now = this.#now[i] as number;
      // What is asked for has its outline at once, and the water rises from the ground in it.
      const from = ghost ? to : begins || this.#hue.getW(i) > 0.5 ? 0 : now;
      this.#after[i] = !ghost && Math.abs(from - to) > 0.01 ? goes++ * PACE[look.pace] : 0;
      this.#from[i] = this.#now[i] = from;
      this.#to[i] = to;
      const jump = look.jumps[i - 1] ?? null;
      const before = look.jets[i - 1]?.high ?? null;
      const up = jump !== null && before !== null && high !== null && high > before;
      this.#hue.setXYZW(i, ...HUES[up ? "water" : hue], ghost ? 1 : 0);
      const more = hue === "water" ? MORE : HUES[hue];
      this.#more.setXYZW(i, ...more, up ? ((before as number) / look.most) * TALL : 99);
      this.#says[i]?.write(says ?? "");
      if (jump && !up) this.#jumps[i - 1]?.write(jump);
    });
    this.#hue.needsUpdate = this.#more.needsUpdate = true;
    this.#adds.draw((c, w, h) => {
      const one = h / (FEW - 1);
      c.direction = "ltr";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `800 ${one * 0.86}px ${sign.font}`;
      c.fillStyle = INK;
      look.jumps.slice(0, FEW - 1).forEach((jump, i) => {
        if (jump) c.fillText(jump, w / 2, (i + 0.55) * one, w * 0.94);
      });
    });
    if (goes) {
      this.#since = this.#calm ? 99 : 0;
      this.#ends = RISES + (goes - 1) * PACE[look.pace];
    }
    const asked = look.jets.findIndex((j) => j.high === null);
    if (asked >= 0) this.#outline(this.#x(asked, many), TALL, many > FEW ? 0.42 : 0.62);
    if (look.counts)
      this.#counts.draw((c, w, h) => {
        c.direction = "ltr";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.font = `800 ${h * 0.5}px ${sign.font}`;
        c.fillStyle = "#ffffff";
        c.shadowColor = "rgb(14 20 34 / 0.95)";
        for (const blur of [14, 7, 3]) {
          c.shadowBlur = blur;
          for (let i = 0; i < many; i++) c.fillText(`${i + 1}`, ((i + 0.5) / many) * w, h * 0.55);
        }
      });
  }
  /** They still come, one after the other, and nothing is asked yet. */
  get comes() {
    return this.#look?.pace === "slow" && this.#since < this.#ends;
  }
  /** A broken line around the water that isn't there yet, round where its head will be. */
  #outline(x: number, high: number, wide: number) {
    this.#ghost.draw((c, w, h) => {
      const one = h / (high + 0.2);
      const [half, top] = [(wide / 2) * one, 0.1 * one];
      c.strokeStyle = "#ffffff";
      c.shadowColor = "rgb(20 16 48 / 0.8)";
      c.shadowBlur = 5;
      c.lineWidth = 6;
      c.setLineDash([17, 13]);
      c.beginPath();
      c.moveTo(w / 2 - half, h);
      c.lineTo(w / 2 - half, top + half);
      c.arc(w / 2, top + half, half, Math.PI, 0);
      c.lineTo(w / 2 + half, h);
      c.stroke();
    });
    const { mesh } = this.#ghost;
    mesh.scale.setScalar(high + 0.2);
    mesh.position.set(x, WATER + (high + 0.2) / 2, 0.1);
  }
  /** The line goes over the heads as they are now. Where one of them isn't on it, the way there and back is red. */
  #draw(look: JetsLook) {
    const many = look.jets.length;
    const on = look.jets.flatMap(({ high }, i) => (high ? [i] : []));
    const key = look.line
      ? `${look.name} ${on.map((i) => `${i}:${(this.#now[i] as number).toFixed(2)}`)}`
      : "";
    if (key === this.#lined) return;
    this.#lined = key;
    const off = look.jets.findIndex((j) => j.hue === "off");
    const at = (i: number) => new T.Vector3(this.#x(i, many), WATER + (this.#now[i] as number) + 0.06, 0.3);
    const parts: [T.Vector3[][], T.Mesh][] = [
      [[], this.#line],
      [[], this.#last],
    ];
    on.slice(1).forEach((i, k) => {
      const was = on[k] as number;
      // Nobody draws a line over those that aren't there yet.
      const gone = i - was > 1 && look.jets.slice(was + 1, i).some((j) => j.high === null);
      if (gone) return;
      (i === off || was === off ? parts[1] : parts[0])?.[0].push([at(was), at(i)]);
    });
    if (look.goes !== null) {
      const was = on.filter((i) => i !== off).pop() ?? 0;
      const to = at(many - 1).setY(WATER + (look.goes / look.most) * TALL + 0.06);
      parts[0]?.[0].push([at(was), to]);
    }
    for (const [ways, mesh] of parts) {
      mesh.geometry.dispose();
      mesh.visible = ways.length > 0;
      if (ways.length) mesh.geometry = ribbon(ways);
    }
  }
  step(dt: number, cam: T.PerspectiveCamera, on: boolean) {
    this.craft.step(dt, cam, on);
    const look = this.#look;
    if (!look) return;
    const many = look.jets.length;
    if (!this.#calm) this.#time += dt;
    this.#since += dt;
    (this.#columns.material.uniforms.time as T.IUniform<number>).value = this.#time;
    const done = look.jets.map((_, i) =>
      Math.min(1, Math.max(0, (this.#since - (this.#after[i] as number)) / RISES)),
    );
    // It shoots a little too high, and comes back.
    const rises = done.map((k) => (k >= 1 ? 1 : 1 - (1 - k) ** 3 + 0.06 * Math.sin(k * Math.PI) * k));
    const size = many > FEW ? 0.62 : 1;
    look.jets.forEach(({ high }, i) => {
      const [from, to] = [this.#from[i] as number, this.#to[i] as number];
      const now = from + (to - from) * (rises[i] as number);
      this.#now[i] = now;
      this.#high.setX(i, now);
      const x = this.#x(i, many);
      const water = high !== null && now > 0.02;
      const stirs = this.#calm ? 1 : 1 + 0.08 * Math.sin(this.#time * 11 + i * 2);
      this.#columns.setMatrixAt(i, M.makeTranslation(x, WATER, 0));
      const put = (at: number, y: number, z: number, s: number) =>
        this.#foam.setMatrixAt(at, M.makeScale(s, s, s).setPosition(x, y, z));
      put(i, WATER + 0.06, 0.34, high === null ? 0 : (water ? 1.05 : 0.6) * size);
      put(MOST + i, WATER + now + 0.02, 0.24, water ? 0.98 * size * stirs : 0);
    });
    this.#high.needsUpdate = true;
    for (let i = many; i < MOST; i++) for (const at of [i, MOST + i]) this.#foam.setMatrixAt(at, GONE);
    for (const m of [this.#columns, this.#foam]) m.instanceMatrix.needsUpdate = true;
    this.#there += ((on ? 1 : 0) - this.#there) * (this.#calm ? 1 : 1 - Math.exp(-dt * (on ? 3 : 8)));
    // A cable with lamps hangs between the camera and the water.
    this.#stage.scene.cables(this.#there < 0.3);
    this.#draw(look);
    for (const { material } of [this.#line, this.#last]) material.opacity = this.#there;
    const comes = this.comes;
    const asked = look.jets.some((j) => j.high === null);
    this.#ghost.mesh.visible = asked && !comes && this.#there > 0.3;
    this.#counts.mesh.visible = look.counts;
    this.#counts.mesh.material.opacity = this.#there;
    this.#counts.mesh.quaternion.copy(cam.quaternion);
    this.#says.forEach((m, i) => {
      const jet = look.jets[i];
      if (!jet?.says) {
        m.step(0, cam);
        return;
      }
      const now = this.#now[i] as number;
      const k = done[i] as number;
      // The number counts up with its water.
      if (jet.high !== null && jet.says === `${jet.high}`)
        m.write(
          `${k >= 1 ? jet.high : Math.min(jet.high, Math.max(0, Math.round((now / TALL) * look.most)))}`,
        );
      m.move(this.craft.out([this.#x(i, many), WATER + now + 0.66, 0.3]));
      m.step(jet.high === null ? (comes ? 0 : this.#there) : Math.min(1, k * 8) * this.#there, cam);
    });
    this.#jumps.forEach((m, i) => {
      const [a, b] = [this.#to[i] as number, this.#to[i + 1] as number];
      const much = Math.min(1, Math.max(0, (done[i + 1] ?? 0) - 0.7) * 4) * this.#there;
      const says = !!look.jumps[i] && much > 0.01;
      // As high as what was added, and never higher than one can write.
      const high = says && b > a ? Math.min(0.46, Math.max(0.3, (b - a) * 0.8)) * much : 0;
      // It stands before the water, so further from the middle it is a little nearer to it.
      TO.set(this.#x(i + 1, many) * 0.965, WATER + (a + b) / 2, 0.3);
      this.#added.setMatrixAt(i, M.compose(TO, cam.quaternion, SIZE.setScalar(high)));
      if (says && b <= a) m.move(this.craft.out([this.#x(i + 0.5, many), EDGE + 0.05, 1.1]));
      m.step(says && b <= a ? much : 0, cam);
    });
    this.#added.instanceMatrix.needsUpdate = true;
    this.#added.visible = !look.counts;
  }
  /** The three circles before the fountain, from left to right. */
  get pads() {
    return [-NEXT, 0, NEXT].map((x) => this.craft.spot(x, PADS));
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 7.6, 15], [0, 1.45, 1.2], 55)
      : this.craft.shot([0, 5.8, 16.4], [0, 2.4, 1], 43);
  }
  dispose() {
    this.#stage.scene.cables(true);
    for (const m of [...this.#says, ...this.#jumps]) m.dispose();
    for (const m of [this.#line, this.#last]) m.geometry.dispose();
    this.craft.dispose();
  }
}
const M = new T.Matrix4();
const TO = new T.Vector3();
const SIZE = new T.Vector3();
const GONE = new T.Matrix4().makeScale(0, 0, 0);
/** A flat line from point to point, whose dashes are all as long. */
function ribbon(ways: readonly T.Vector3[][]): T.BufferGeometry {
  const [xyz, uv, index]: [number[], number[], number[]] = [[], [], []];
  let gone = 0;
  for (const [a, b] of ways as [T.Vector3, T.Vector3][]) {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const far = Math.hypot(dx, dy);
    const [nx, ny] = [(-dy / far) * 0.045, (dx / far) * 0.045];
    const n = xyz.length / 3;
    for (const [p, u] of [
      [a, gone],
      [b, gone + far],
    ] as const)
      for (const s of [-1, 1]) {
        xyz.push(p.x + nx * s, p.y + ny * s, p.z);
        uv.push(u / 0.34, (s + 1) / 2);
      }
    gone += far;
    index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}
/** Where the jets are, and the circle that calls one in. */
export const JETS_ROW = { ground: GROUND, line: CALLS, pads: PADS } as const;
