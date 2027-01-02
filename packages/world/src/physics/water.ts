import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { BAR, BOARD, BOUNCE, basin, IN, OWN } from "./basin";
import { Inks, outline } from "./ink";
import { type Hour, paint } from "./light";
import { depth, Plunge } from "./motion";
import { Bodies, type Body, Line } from "./things";
import type { Word } from "./words";

/** What hangs over the water: an apple beside a coin, or ice beside iron, with three cubes of one size behind them. */
export type Wets = "pair" | "cubes";
/** What a point at the side shows in it. */
export type Idea = "push" | "air" | "fall" | "size" | "weight" | "shape";
/** How many of a kind a cubic centimetre weighs, in grams. The game says so: it only shows what follows from it. */
export type Dense = Record<"apple" | "ice" | "copper" | "iron", number>;

const SIZE = { apple: 0.19, coin: 0.11, ice: 0.34, iron: 0.15, cube: 0.3 };
/** From where they fall, and how they stand beside each other. */
const HANGS = { pair: 2.3, cubes: 2.52 };
const X = { pair: 0.55, cubes: 0.41 };
const FRONT = 0.1;
const CUBES = [-0.82, 0, 0.82];
export const COLOURS = { cu: "#ffb487", h2o: "#9fe0ff", fe: "#e6e9f2" };
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** `n` counts as if light came from the bright way too. */
const METAL = (tint: string) => `vec3 r=reflect(normalize(vP-cameraPosition),n);float b=vn(vO.xy*31.);
 c=mix(vec3(.74,.68,.60),mix(vec3(.84,.82,.80),vec3(1.06,1.06,1.1),smoothstep(.0,.8,r.y)),smoothstep(-.35,.12,r.y))*vec3(${tint})*(.9+.14*b);c*=1.-.42*max(0.,n.y);c*=1.-.30*smoothstep(.70,.74,length(vO.xy)/.11)*(1.-smoothstep(.80,.84,length(vO.xy)/.11));`;
const COPPER = "1.30,.52,.24";
const see = "vec3 e_=normalize(cameraPosition-vP);float k_=pow(1.-max(0.,dot(n,e_)),2.);";

/** The water beside the way, and what is tried in it. */
export class Water {
  readonly group: T.Group;
  /** The ink around it. */
  readonly lines: Inks;
  readonly #hits;
  readonly #apples: Bodies;
  readonly #iron: Bodies;
  readonly #coin: T.Mesh;
  readonly #ice: T.Mesh;
  readonly #cubes: T.Mesh[];
  readonly #boat: T.Mesh;
  readonly #strings = [0, 1].map(() => new Line("#efe3c4", 0.007));
  readonly #arrows: Arrow[];
  readonly #air: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  readonly #rising: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  readonly #calm: boolean;
  readonly #falls: readonly [Plunge, Plunge, Plunge, Plunge];
  #wets: Wets | null = null;
  #idea: Idea | null = null;
  /** How much of what the last point shows is there. */
  #much = 0;
  #shows: Idea | null = null;
  /** Since they began to fall, in seconds. Less than 0: they hang there. */
  #t = -1;
  #time = 0;
  #over: (() => void) | null = null;

  constructor(now: Hour, dense: Dense, calm: boolean) {
    this.#calm = calm;
    const { group, hits } = basin(now);
    this.group = group;
    this.#hits = hits;
    this.#apples = new Bodies("apple", 1, now);
    this.#iron = new Bodies("iron", 1, now);
    const own = (code: string, more: object = {}) =>
      paint(now, `ink=0.;${code}${BOUNCE}`, {
        vertex: OWN,
        head: "varying vec3 vO;float ink;",
        after: "c=mix(c,vec3(.055,.040,.085),clamp(ink,0.,1.)*.9);solid=max(solid,ink);",
        ...more,
      });
    /** The ink along the edges of a cube, which is so big from its middle to its side. */
    const edges = (half: number) =>
      `vec3 a_=abs(vO)/${half.toFixed(3)};float m_=max(a_.x,max(a_.y,a_.z)),l_=min(a_.x,min(a_.y,a_.z)),e0=a_.x+a_.y+a_.z-m_-l_;ink=smoothstep(.90,.945,e0+.03*(vn(vO.xy*40.+vO.z*31.)-.5));c*=a_.y>=m_?1.08:a_.x>=m_?.74:1.;`;
    this.#coin = new T.Mesh(
      new T.CylinderGeometry(SIZE.coin, SIZE.coin, 0.028, 40).rotateX(Math.PI / 2),
      own(
        `${METAL(COPPER)}float r_=length(vO.xy)/${SIZE.coin};ink=max(smoothstep(.91,.95,r_),smoothstep(.03,.015,abs(r_-.78))*.8);`,
      ),
    );
    const cube = (size: number) => new RoundedBoxGeometry(size, size, size, 2, size * 0.07);
    this.#ice = new T.Mesh(
      cube(SIZE.ice),
      own(
        `${see}float a=vn(vO.xy*9.+vO.z*7.),b=vn(vO.yz*17.);c=mix(vec3(.66,.84,.94),vec3(1.08,1.12,1.14),clamp(k_*1.1+.5*a+.25*b-.15,0.,1.));solid=.72+.28*k_;${edges(SIZE.ice / 2)}`,
        { transparent: true },
      ),
    );
    this.#cubes = [
      // The inside of an apple, with its skin on top.
      `c=mix(vec3(.97,.90,.70),vec3(.90,.80,.55),vn(vO.xy*13.+vO.z*9.));c=mix(c,vec3(.80,.11,.08),smoothstep(.118,.126,vO.y));${edges(SIZE.cube / 2)}`,
      `${see}c=mix(vec3(.20,.62,.86),vec3(.74,.92,1.05),clamp(k_*1.2+.16*vn(vO.xy*7.+time*.4),0.,1.));solid=.80+.2*k_;${edges(SIZE.cube / 2)}`,
      `${METAL(COPPER).replace(/c\*=1[^;]*;$/, "")}${edges(SIZE.cube / 2)}`,
    ].map((code, i) => new T.Mesh(cube(SIZE.cube), own(code, { transparent: i === 1 })));
    this.#cubes.forEach((m, i) => {
      m.position.set(CUBES[i] ?? 0, BOARD.y + SIZE.cube / 2, BOARD.z);
      m.rotation.y = 0.42;
    });
    this.#boat = new T.Mesh(
      hull(),
      own(`${METAL("0.62,.66,.76")}c*=gl_FrontFacing?1.:.5;`, { side: T.DoubleSide }),
    );
    this.#boat.add(outline(this.#boat.geometry, 0.009));
    this.#arrows = [0, 1].map(() => new Arrow());
    // Small rooms with air between the cells of the apple.
    this.#air = dots(46, (i) => {
      const a = i * 2.4;
      const r = SIZE.apple * 0.86 * Math.sqrt((i + 0.5) / 46);
      return [Math.cos(a) * r, Math.sin(a) * r * 0.9, SIZE.apple * 1.1, 0.5 + chance(i) * 0.9];
    });
    this.#rising = dots(26, () => [0, 0, 0, 1]);
    const rest = (what: keyof Dense, tall: number, round: boolean) =>
      dense[what] < 1 ? IN.water + tall * (0.5 - depth(dense[what], round)) : null;
    const low = IN.floor;
    this.#falls = [
      new Plunge(HANGS.pair, IN.water, rest("apple", SIZE.apple * 2, true) ?? low, dense.apple < 1),
      new Plunge(HANGS.pair, IN.water, rest("copper", SIZE.coin * 2, true) ?? low + 0.09, dense.copper < 1),
      new Plunge(HANGS.cubes, IN.water, rest("ice", SIZE.ice, false) ?? low, dense.ice < 1),
      new Plunge(HANGS.cubes, IN.water, rest("iron", SIZE.iron * 2, true) ?? low + SIZE.iron, dense.iron < 1),
    ];
    group.add(this.#apples.mesh, this.#iron.mesh, this.#coin, this.#ice, this.#boat, this.#air, this.#rising);
    this.lines = new Inks(group);
    group.add(...this.#cubes, ...this.#strings.map((l) => l.mesh), ...this.#arrows.map((a) => a.mesh));
    this.set(null, false);
  }
  /** At once: what hangs there, or how it lies once it fell. */
  set(wets: Wets | null, wet: boolean, idea: Idea | null = null) {
    this.#over?.();
    this.#over = null;
    this.#wets = wets;
    this.#t = wet ? 99 : -1;
    this.#idea = idea;
    if (!idea) this.#much = 0;
  }
  think(idea: Idea | null) {
    this.#idea = idea;
  }
  /** They fall. It is over when one saw what became of them. */
  drop(): Promise<void> {
    this.#t = 0;
    return new Promise((done) => {
      this.#over = done;
    });
  }
  get #pair() {
    const [a, b, c, d] = this.#falls;
    return this.#wets === "cubes" ? ([c, d] as const) : ([a, b] as const);
  }

  /** `show`: how much of what is tried here is seen. */
  step(dt: number, show: number, words: Word[], big: number) {
    this.#time += dt;
    const wets = this.#wets;
    const there = wets ? show : 0;
    if (this.#t >= 0) this.#t += this.#calm && this.#t < 50 ? dt + 9 : dt;
    const pair = this.#pair;
    if (this.#over && this.#t > Math.max(...pair.map((p) => p.long)) + (this.#calm ? 9 : 0)) {
      this.#over();
      this.#over = null;
    }
    const shows = (this.#idea !== this.#shows && this.#much > 0.02) || !this.#idea ? 0 : 1;
    if (shows) this.#shows = this.#idea;
    this.#much = this.#calm ? shows : clamp(this.#much + (shows ? dt : -dt) * 3.4);
    const k = this.#much * this.#much * (3 - 2 * this.#much) * there;
    const idea = this.#shows;

    const far = wets ? X[wets] : 0;
    const sway = this.#calm || this.#t >= 0 ? 0 : 0.012 * Math.sin(this.#time * 1.2);
    const at = pair.map((p, i) => new T.Vector3((i ? far : -far) + sway, p.at(this.#t), FRONT));
    const [left, right] = at as [T.Vector3, T.Vector3];
    const lean = pair.map((p, i) => p.lean(this.#t, i));
    const apples: Body[] = [];
    if (wets === "pair")
      apples.push({ at: left, size: SIZE.apple, lean: 0.1 + (lean[0] ?? 0), turn: 0.6, show: there });
    this.#apples.set(apples);
    this.#iron.set(wets === "cubes" ? [{ at: right, size: SIZE.iron, show: there }] : []);
    const place = (m: T.Mesh, on: boolean, p: T.Vector3) => {
      m.visible = on && there > 0.02;
      m.position.copy(p);
      m.scale.setScalar(Math.max(0.01, there));
    };
    place(this.#coin, wets === "pair", right);
    const lies = pair[1].lies(this.#t);
    this.#coin.rotation.set(-0.5 * lies, 0.9 * (lean[1] ?? 0), 0.25 * lies);
    place(this.#ice, wets === "cubes", left);
    this.#ice.rotation.set(0.03, 0.38, 0.05 + 0.5 * (lean[0] ?? 0));
    at.forEach((p, i) => {
      const hangs = this.#t < 0 && there > 0;
      if (hangs) this.#strings[i]?.put(p, new T.Vector3(i ? far : -far, BAR - 0.05, FRONT - 0.06), there);
      else this.#strings[i]?.hide();
      const hit = this.#hits.value[i];
      const since = this.#t - (pair[i]?.enters ?? 0);
      hit?.set(i ? far : -far, since > 0 ? since : 99, since > 0 ? (i || wets === "cubes" ? 0.5 : 0.9) : 0);
    });
    // The board at its back: cubes of one size, in the round about them, and for whoever asks about the size.
    const stand = wets === "cubes" ? there : idea === "size" ? k : 0;
    for (const m of this.#cubes) {
      m.visible = stand > 0.02;
      m.scale.setScalar(Math.max(0.01, stand));
      m.position.y = BOARD.y + (SIZE.cube / 2) * stand;
    }
    this.#ideas(idea, k, wets, at, words, big);
    this.#bubbles(at[1] as T.Vector3, pair[1]);
    if (!wets) return;
    const word = (text: string, colour: string | undefined, p: T.Vector3, dx: number, dy: number, size = 16, much = there) =>
      words.push({ key: `wet ${p.z > 0 ? "a" : "b"}`, text, colour, size: size * big, at: this.group.localToWorld(new T.Vector3(p.x + dx, p.y + dy, p.z + 0.2)), show: much }); // biome-ignore format: in a line
    if (wets === "pair") word("Cu", COLOURS.cu, right, 0.24, 0);
    else {
      word("H₂O", COLOURS.h2o, left, this.#t < 0 ? -0.36 : 0, this.#t < 0 ? 0.04 : -0.27);
      word("Fe", COLOURS.fe, right, 0.32, this.#t < 0 ? 0.04 : 0);
    }
    if (stand > 0.02)
      CUBES.forEach((x, i) => {
        const on = new T.Vector3(x, BOARD.y + SIZE.cube, BOARD.z);
        const name = ["תפוח", "H₂O", "Cu"][i] ?? "";
        word(name, [undefined, COLOURS.h2o, COLOURS.cu][i], on, 0, -SIZE.cube - 0.1, 14, stand);
        if (wets === "cubes")
          words.push({ key: "much", text: ["0.8", "1", "9"][i] ?? "", gold: true, size: 20 * big, at: this.group.localToWorld(on.clone().setY(on.y + 0.13)), show: stand }); // biome-ignore format: in a line
      });
  }
  /** What the points at the sides show. None of them says what floats. */
  #ideas(idea: Idea | null, k: number, wets: Wets | null, at: T.Vector3[], words: Word[], big: number) {
    for (const a of this.#arrows) a.mesh.visible = false;
    const [left, right] = at as [T.Vector3, T.Vector3];
    const wet = this.#t >= 0;
    if (idea === "push") {
      // As strong as the water that each of them pushes away.
      const long = wets === "cubes" ? [0.42, 0.24] : [0.42, 0.12];
      at.forEach((p, i) => {
        const low = wet ? Math.min(p.y, IN.water) : IN.water - 0.2;
        const size = i ? (wets === "cubes" ? SIZE.iron : SIZE.coin) : SIZE.apple;
        const top = Math.max(IN.floor + 0.03 + (long[i] ?? 0), low - (wet ? size + 0.06 : 0));
        this.#arrows[i]?.put(
          new T.Vector3(p.x, top - (long[i] ?? 0), p.z + 0.14),
          long[i] ?? 0,
          "#8fe0ff",
          k,
        );
      });
    }
    if (idea === "fall")
      at.forEach((p, i) => {
        this.#arrows[i]?.put(new T.Vector3(p.x - (wet ? 0 : i ? 0.3 : -0.3), 2.5, 0.2), -0.42, "#ffd76a", k);
      });
    this.#air.visible = idea === "air" && k > 0.02;
    const fruit = wets === "cubes" ? new T.Vector3(CUBES[0], BOARD.y + 0.15, BOARD.z + 0.14) : left;
    this.#air.position.copy(fruit);
    this.#air.scale.setScalar(wets === "cubes" ? 0.72 : 1);
    (this.#air.material.uniforms.show as T.IUniform<number>).value = k;
    const say = (text: string, p: T.Vector3, dy: number) =>
      words.push({ key: "idea", text, size: 15 * big, at: this.group.localToWorld(new T.Vector3(p.x, p.y + dy, p.z + 0.2)), show: k }); // biome-ignore format: in a line
    if (idea === "weight" && wets === "pair") {
      say("150 גרם", left, -0.33);
      say("8 גרם", right, -0.25);
    }
    this.#boat.visible = idea === "shape" && k > 0.02;
    if (!this.#boat.visible) return;
    const rocks = this.#calm ? 0 : Math.sin(this.#time * 1.5);
    this.#boat.position.set(0.02, IN.water + 0.012 * rocks + 0.3 * (1 - k), -0.02);
    this.#boat.rotation.set(0.03 * rocks, 0.12, 0.02 * rocks);
    this.#boat.scale.setScalar(Math.max(0.01, k));
    if (wets !== "pair") return;
    const top = this.#boat.position;
    words.push({ key: "wet", text: "Fe", colour: COLOURS.fe, size: 15 * big, at: this.group.localToWorld(new T.Vector3(top.x, top.y + 0.27, 0.2)), show: k }); // biome-ignore format: in a line
  }
  /** Air that what sinks took down with it. */
  #bubbles(from: T.Vector3, p: Plunge) {
    const since = this.#t - p.enters;
    const on = since > 0 && since < 6 && !this.#calm;
    this.#rising.visible = on;
    if (!on) return;
    const g = this.#rising.geometry.getAttribute("position") as T.BufferAttribute;
    for (let i = 0; i < g.count; i++) {
      const born = chance(i) * 1.3;
      const age = since - born;
      const y = p.at(p.enters + born) + 0.06 + Math.max(0, age) * (0.34 + 0.3 * chance(i, 2));
      const gone = age < 0 || y > IN.water - 0.01;
      g.setXYZ(
        i,
        from.x + (chance(i, 3) - 0.5) * 0.16 + 0.015 * Math.sin(age * 7 + i),
        gone ? -9 : y,
        FRONT + 0.06,
      );
    }
    g.needsUpdate = true;
    (this.#rising.material.uniforms.show as T.IUniform<number>).value = 0.9;
  }
  /** How high the picture is in points, for what is drawn as points. */
  size(high: number) {
    for (const d of [this.#air, this.#rising]) (d.material.uniforms.high as T.IUniform<number>).value = high;
  }
}
const chance = (i: number, k = 0) => {
  const v = Math.sin(i * 91.7 + k * 47.3 + 1.3) * 43758.5453;
  return v - Math.floor(v);
};

/** A small boat of thin iron, one piece. */
function hull() {
  const at: number[] = [];
  const index: number[] = [];
  const [n, m] = [18, 8];
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const t = (i / n) * 2 - 1;
      const a = (j / m) * Math.PI;
      const wide = 0.15 * (1 - Math.abs(t) ** 2.6) ** 0.8 + 0.002;
      const deep = 0.16 * (1 - 0.55 * Math.abs(t) ** 3);
      at.push(t * 0.3, 0.09 + 0.05 * t * t - Math.sin(a) ** 0.7 * deep, -Math.cos(a) * wide);
    }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j;
      index.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** An arrow of light: which way something is pushed, and how hard. */
export class Arrow {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  constructor() {
    // Flat, and it looks at whoever looks at it.
    const s = new T.Shape().moveTo(-0.032, 0).lineTo(0.032, 0).lineTo(0.032, 0.62).lineTo(0.085, 0.62).lineTo(0, 1).lineTo(-0.085, 0.62).lineTo(-0.032, 0.62); // biome-ignore format: in a line
    this.mesh = new T.Mesh(
      new T.ShapeGeometry(s),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: T.DoubleSide,
        uniforms: { colour: { value: new T.Color() }, show: { value: 0 } },
        vertexShader:
          "varying float y;void main(){y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying float y;uniform vec3 colour;uniform float show;void main(){gl_FragColor=vec4(mix(colour,vec3(1.),.35*y),show*(.55+.45*y));}",
      }),
    );
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
  }
  /** `long`: in metres, and less than 0 is down. `turn`: away from up, against the clock. */
  put(at: T.Vector3, long: number, colour: string, show: number, turn = 0) {
    this.mesh.rotation.z = turn;
    this.mesh.visible = show > 0.02;
    this.mesh.position.copy(at);
    const wide = Math.min(1, 0.45 + Math.abs(long) * 1.3);
    this.mesh.scale.set(wide, long * show, 1);
    (this.mesh.material.uniforms.colour as T.IUniform<T.Color>).value.setStyle(
      colour,
      T.LinearSRGBColorSpace,
    );
    (this.mesh.material.uniforms.show as T.IUniform<number>).value = show;
  }
}

/** Small round lights: bubbles, and the rooms in an apple. */
export function dots(n: number, where: (i: number) => [x: number, y: number, z: number, size: number]) {
  const all = Array.from({ length: n }, (_, i) => where(i));
  const g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      all.flatMap((a) => a.slice(0, 3)),
      3,
    ),
  );
  g.setAttribute(
    "big",
    new T.Float32BufferAttribute(
      all.map((a) => a[3]),
      1,
    ),
  );
  const d = new T.Points(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      uniforms: { high: { value: 800 }, show: { value: 0 } },
      vertexShader:
        "attribute float big;uniform float high;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=max(2.,high*.024*big/-p.z);}",
      fragmentShader:
        "uniform float show;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.92,1.,1.),show*((1.-smoothstep(.86,1.,r))*.35+.65*smoothstep(.62,.84,r)*(1.-smoothstep(.90,1.,r))));}",
    }),
  );
  d.frustumCulled = false;
  d.renderOrder = 6;
  return d;
}
