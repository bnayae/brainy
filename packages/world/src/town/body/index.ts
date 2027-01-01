import * as T from "three";
import type { Blob3D } from "../../street/load";
import { colour, Kit, letGo } from "../../ways/kit";
import type { Live, Stage } from "../live";
import { Words } from "../words/spots";
import { paints } from "./paint";
import { type BodyData, inkedOf, shapesOf } from "./shapes";

/** What there is to learn here later, where its name hangs, and where one stands before it. */
export const SUBJECTS = [
  { name: "השלדים", at: [-5.2, 6.2, 19], to: [-1.6, 25.4] },
  { name: "המוח והעצבים", at: [0, 13.2, -36.6], to: [0, -34.6] },
  { name: "מערכת החיסון", at: [6.9, 3.9, 9.6], to: [4.3, 7.4] },
  { name: "DNA", at: [18.2, 7.7, -7], to: [14.2, -4.2] },
] as const;
/** What the two colours of the blood say, each where its side bridge is. Nothing leads anywhere from there. */
const TOLD = [
  { name: "דם עם חמצן: O₂", at: [8.6, 2.9, 4] },
  { name: "דם בלי חמצן. באמת הוא אדום כהה", at: [-8.6, 2.9, 4] },
] as const;
/** From how near one reads that, in metres. */
const BY = 6.5;
/** From how near a name is read, and from where on whoever came doesn't need it any more, in metres. */
const [READ, HERE] = [30, 3];
/** How far over whoever stands on a bone its name hangs, in metres. */
const OVER = 2.2;
/** Beats in a second, as of somebody who walks. */
const PULSE = 1.25;
/** How many red cells swim in the canal, and how fast the blood flows, in metres a second. */
const CELLS = 64;
/** From how near one sees the red cells, and the ink around a skeleton, in metres. */
const [SWIMS, DRAWN] = [30, 58];
const SKELETONS: readonly string[] = ["leap", "run", "still", "fox"];
const FLOW = 0.62;

const V = (p: readonly number[]) => new T.Vector3(...(p as [number, number, number]));
const lineOf = (points: readonly (readonly number[])[]) => new T.CatmullRomCurve3(points.map(V));
const box = new T.Box2();

/**
 * What the street of the body has and no other place: the hall of bones, the heart with the blood around the square, the
 * brain whose light runs to the hand, the cell with its DNA, and the plate in the stone whose bones light up under one's
 * feet. Its code comes only with that street.
 */
export class Body implements Live {
  readonly group = new T.Group();
  /** What throws no shadow. */
  readonly glows: T.Object3D[] = [];
  readonly #data: BodyData;
  readonly #kit: Kit;
  readonly #calm: boolean;
  readonly #beat = { value: new T.Vector4() };
  readonly #dna: T.Group;
  readonly #cells: T.InstancedMesh[];
  readonly #swims: { line: T.CatmullRomCurve3; long: number };
  readonly #white = new T.Group();
  readonly #inks: T.Mesh[] = [];
  readonly #names: readonly { words: Words; at: T.Vector3; to?: readonly [number, number] }[];
  readonly #bone = new Words(20);
  readonly #bones: Uint8Array;
  readonly #under = { bone: { value: 0 }, lit: { value: 0 } };
  readonly #high = { value: 1000 };
  #t = 0;

  constructor({ scene, calm }: Stage, blob: Blob3D) {
    const data = blob as unknown as BodyData;
    this.#data = data;
    this.#calm = calm;
    this.#kit = new Kit(scene, {});
    const shapes = shapesOf(blob);
    const paint = paints(scene);
    const shape = (name: string) => shapes.get(name) as T.BufferGeometry;
    const both = (name: string, beat?: T.IUniform<T.Vector4>) =>
      [
        new T.Mesh(shape(name), paint.solid(shape(name), beat)),
        new T.Mesh(inkedOf(shape(name)), paint.ink(shape(name), beat)),
      ] as const;

    // What stands still, and what only moves as a whole.
    this.#dna = new T.Group().add(...both("dna"));
    this.#dna.position.set(...data.dna);
    this.#white.add(...both("white"));
    this.#white.position.set(...data.white);
    this.#beat.value.set(...data.heart, 0);
    const apart = ["dna", "white", "red", "heart"];
    for (const { name, ink } of data.groups) {
      if (apart.includes(name)) continue;
      const [shown, line] = both(name);
      this.group.add(shown);
      if (ink) this.group.add(line);
      if (SKELETONS.includes(name)) this.#inks.push(line);
    }
    this.group.add(this.#dna, this.#white, ...both("heart", this.#beat));

    // The blood: red on its way out of the heart, and blue on the way back, after it gave its oxygen away.
    const line = lineOf(data.flows.map(([x, z]) => [x, 0.07, z]));
    this.#swims = { line, long: line.getLength() };
    line.arcLengthDivisions = 400;
    const red = shape("red");
    this.#cells = [paint.solid, paint.ink].map((make) => {
      const m = new T.InstancedMesh(red, make(red), CELLS);
      m.frustumCulled = false;
      return m;
    });
    this.#tells(this.#cells[0] as T.InstancedMesh);
    this.#swim();
    this.group.add(...this.#cells, this.#blood(line));

    this.#glass();
    this.#nerves();
    this.#lights();
    this.#skin(blob.skin as Uint16Array);
    this.group.add(...this.glows);

    this.#bones = blob.bones as Uint8Array;
    this.#plate(scene);
    const hangs = (name: string, at: readonly number[], to?: readonly [number, number]) => {
      const words = new Words(to ? 17 : 15);
      words.write(name, name === "DNA" ? "ltr" : "rtl");
      return { words, at: V(at), to };
    };
    this.#names = [
      ...SUBJECTS.map(({ name, at, to }) => hangs(name, at, to)),
      ...TOLD.map(({ name, at }) => hangs(name, at)),
    ];
    const over = [...this.#names.map((n) => n.words.mesh), this.#bone.mesh];
    this.glows.push(...over);
    this.group.add(...over);
  }

  /** The colour of a cell is where it is on its way. */
  #tells(cells: T.InstancedMesh) {
    const m = cells.material as T.ShaderMaterial;
    m.uniforms.turns = { value: 0 };
    m.vertexShader = `uniform float turns;${m.vertexShader}`.replace(
      "vC=tint;",
      `vC=vec4(mix(vec3(.94,.38,.30),vec3(.54,.37,.69),smoothstep(.45,.55,fract((float(gl_InstanceID)+.5)/${CELLS}.+turns))),tint.a);`,
    );
  }
  #swim() {
    const { line, long } = this.#swims;
    const turns = (this.#t * FLOW) / long;
    const m = new T.Matrix4();
    const e = new T.Euler();
    for (let i = 0; i < CELLS; i++) {
      const t = ((i + 0.5) / CELLS + turns) % 1;
      const [p, d] = [line.getPointAt(t), line.getTangentAt(t)];
      const aside = (((i * 37) % 10) / 10 - 0.5) * 0.9;
      const roll = this.#t * 0.5 + i;
      m.makeRotationFromEuler(e.set(0.2 * Math.sin(roll), i, 0.18 * Math.cos(roll * 1.3)));
      m.setPosition(p.x - d.z * aside, 0.15, p.z + d.x * aside);
      for (const c of this.#cells) c.setMatrixAt(i, m);
    }
    for (const c of this.#cells) c.instanceMatrix.needsUpdate = true;
    const u = (this.#cells[0] as T.InstancedMesh<T.BufferGeometry, T.ShaderMaterial>).material.uniforms.turns;
    if (u) u.value = turns % 1;
  }
  #blood(line: T.CatmullRomCurve3) {
    const many = 170;
    const long = this.#swims.long;
    const [at, uv, index]: number[][] = [[], [], []];
    for (let i = 0; i <= many; i++) {
      const [p, d] = [line.getPointAt(i / many), line.getTangentAt(i / many)];
      at?.push(p.x + d.z * 0.87, 0.07, p.z - d.x * 0.87, p.x - d.z * 0.87, 0.07, p.z + d.x * 0.87);
      uv?.push(0, (i / many) * long, 1, (i / many) * long);
      if (i < many) index?.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(at ?? [], 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv ?? [], 2));
    g.setIndex(index ?? []);
    g.computeVertexNormals();
    return this.#kit.pane(
      g,
      `void main(){float e=min(vU.x,1.-vU.x);vec2 q=vec2(vU.x*1.7,vU.y-time*${FLOW});float w=fbm(q*vec2(2.2,1.1)),l=smoothstep(.60,.66,fbm(q*vec2(3.,.8)+w)),t=smoothstep(.44,.56,vU.y/${long.toFixed(2)});
vec3 c=mix(mix(vec3(.78,.13,.12),vec3(.98,.36,.27),w*1.3),mix(vec3(.24,.20,.48),vec3(.42,.42,.80),w*1.3),t);c+=mix(vec3(1.,.72,.6),vec3(.7,.75,1.),t)*l*.38;gl_FragColor=vec4(c*mix(.55,1.,smoothstep(.0,.10,e)),1.);}`,
    );
  }
  /** The cell around the strand of DNA, and the skin of the white cell. */
  #glass() {
    const { bubble, white } = this.#data;
    const clear = { transparent: true, side: T.FrontSide } as const;
    const ball = this.#kit.pane(
      new T.SphereGeometry(bubble[3], 40, 26),
      "void main(){vec3 V=normalize(cameraPosition-vP),N=normalize(vN);float f=pow(1.-abs(dot(N,V)),2.6),hot=smoothstep(.975,.99,dot(reflect(-V,N),normalize(vec3(-.6,.62,.5))));gl_FragColor=vec4(mix(vec3(.62,.88,.86),vec3(1.),f*.5+hot),.10+.62*f+hot*.8);}",
      {},
      { ...clear, depthWrite: false },
    );
    ball.position.set(bubble[0], bubble[1], bubble[2]);
    const g = new T.SphereGeometry(1.5, 64, 42);
    const p = g.getAttribute("position");
    const v = new T.Vector3();
    const wave = ({ x, y, z }: T.Vector3, f: number, o: number) =>
      Math.sin(x * f + 1.7 * Math.sin(y * f * 0.8 + o)) *
        Math.cos(y * f * 1.1 + 1.3 * Math.sin(z * f * 0.9 - o)) *
        0.5 +
      0.5 * Math.sin(z * f * 1.05 + 1.5 * Math.sin(x * f * 0.7 + o * 2));
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const r = 1.42 + 0.1 * wave(v, 3.1, 0.4) + 0.12 * (1 - Math.abs(wave(v, 8.5, 1.9))) ** 2;
      p.setXYZ(i, v.x * r, v.y * r * 0.96, v.z * r);
    }
    g.computeVertexNormals();
    const skin = this.#kit.pane(
      g,
      "void main(){vec3 V=normalize(cameraPosition-vP),N=normalize(vN),S=normalize(vec3(-.74,.44,.36));if(dot(N,V)<0.)N=-N;float f=pow(1.-dot(N,V),1.9),l=dot(N,S)*.5+.5,hot=smoothstep(.955,.985,dot(reflect(-V,N),S));vec3 c=mix(vec3(.62,.66,.90),vec3(1.,.98,.94),l);gl_FragColor=vec4(mix(c,vec3(.86,.82,1.),f*.6)+hot*.35,clamp(.42+.56*f+hot*.5+.10*l,0.,1.));}",
      {},
      { ...clear, depthWrite: true },
    );
    skin.position.set(...white);
    this.#membrane = skin;
    for (const m of [ball, skin]) {
      m.renderOrder = 4;
      this.glows.push(m);
    }
  }
  #membrane!: T.Mesh;
  /** What the brain says: light that runs along the nerve to the hand, and out into its fingers. */
  #nerves() {
    const all = this.#data.nerves.map((points, i) => ({ line: lineOf(points), first: i === 0 }));
    const long = all[0]?.line.getLength() ?? 1;
    for (const [thick, soft] of [
      [1, 0],
      [3.4, 1],
    ] as const) {
      const shapes = all.map(({ line, first }) => {
        const g = new T.TubeGeometry(line, first ? 130 : 26, (first ? 0.06 : 0.03) * thick, 6);
        const uv = g.getAttribute("uv");
        // How far along the way from the brain, in metres.
        const own = line.getLength();
        for (let k = 0; k < uv.count; k++) uv.setX(k, first ? uv.getX(k) * own : long + uv.getX(k) * own);
        return g;
      });
      for (const g of shapes) {
        const m = this.#kit.pane(
          g,
          soft
            ? "void main(){float p=fract((vU.x-time*9.)/14.);float k=.05+.5*smoothstep(.86,1.,p)*smoothstep(1.,.985,p);gl_FragColor=vec4(vec3(1.,.66,.22)*k,1.);}"
            : "void main(){float p=fract((vU.x-time*9.)/14.);float k=smoothstep(.80,1.,p);gl_FragColor=vec4(mix(vec3(.98,.70,.24),vec3(1.,.98,.88),k),1.);}",
          {},
          soft
            ? { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.FrontSide }
            : {},
        );
        if (soft) m.renderOrder = 5;
        this.glows.push(m);
      }
    }
  }
  /** Every small light of the street, in one go. */
  #lights() {
    const { glows, nerves } = this.#data;
    const tips = nerves.slice(1).map((l) => [...(l.at(-1) ?? [0, 0, 0]), 0.5, 0.5, 0.35, 0.09]);
    const all = [...glows, ...tips];
    const g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        all.flatMap((v) => v.slice(0, 3)),
        3,
      ),
    );
    g.setAttribute(
      "col",
      new T.Float32BufferAttribute(
        all.flatMap((v) => [...v.slice(4, 7), v[3] ?? 1]),
        4,
      ),
    );
    const m = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { h: this.#high },
        vertexShader:
          "uniform float h;attribute vec4 col;varying vec3 c;void main(){c=col.rgb;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(h*projectionMatrix[1][1]*col.a/max(.1,-p.z),h*.5);p.z+=min(.4,-p.z*.05);gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-r),2.4),1.);}",
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 6;
    this.glows.push(m);
  }
  /** The skin between the long fingers of the flying fox. */
  #skin(points: Uint16Array) {
    const g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.BufferAttribute(
        Float32Array.from(points, (v) => v / 1000 - 16),
        3,
      ),
    );
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        color: colour("#ffcf92"),
        transparent: true,
        opacity: 0.5,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    m.renderOrder = 3;
    this.glows.push(m);
  }
  /** The ground knows which bone somebody stands on, and lights it. */
  #plate({ ground }: Stage["scene"]) {
    const { side } = this.#data.plate;
    const map = new T.DataTexture(this.#bones, side, side, T.RedFormat);
    map.needsUpdate = true;
    const { material: m } = ground;
    Object.assign(m.uniforms, { bones: { value: map }, bone: this.#under.bone, litBone: this.#under.lit });
    m.fragmentShader = m.fragmentShader
      .replace("void main(){", "uniform sampler2D bones;uniform float bone,litBone;void main(){")
      .replace("/*bones*/", "lit1=litBone;me=bone>.5&&abs(texture2D(bones,pu).r*255.-bone)<.5?litBone:0.;");
    this.#map = map;
  }
  #map!: T.DataTexture;
  /** Which bone is there, from 1 on. 0: none. */
  #boneAt(x: number, z: number) {
    const { square, plate } = this.#data;
    const [i, j] = [x - square.at[0], z - square.at[1]].map((v) =>
      Math.floor((v / (2 * square.r) + 0.5) * plate.side),
    ) as [number, number];
    return i < 0 || j < 0 || i >= plate.side || j >= plate.side ? 0 : (this.#bones[j * plate.side + i] ?? 0);
  }
  /** How much the camera should rise, from 0 to 1: from higher one reads the plate. */
  rises(x: number, z: number): number {
    const { at, r } = this.#data.square;
    return T.MathUtils.smoothstep(r - Math.hypot(x - at[0], z - at[1]), 0, 2.6);
  }
  /** The name under a finger (from 0 to 1, from the left and from the top), and where one goes then. */
  tap(x: number, y: number, cam: T.PerspectiveCamera): readonly [number, number] | null {
    const p = new T.Vector3();
    for (const { words, to } of this.#names) {
      if (!to || !words.mesh.visible) continue;
      p.copy(words.mesh.position).project(cam);
      const [a, b] = [(p.x + 1) / 2, (1 - p.y) / 2];
      box.min.set(a - 0.05 - 0.09 / Math.max(0.5, cam.aspect), b - 0.035);
      box.max.set(a + 0.05 + 0.09 / Math.max(0.5, cam.aspect), b + 0.035);
      if (p.z < 1 && box.containsPoint(new T.Vector2(x, y))) return to;
    }
    return null;
  }

  step(
    dt: number,
    _eye: T.Vector3,
    cam: T.PerspectiveCamera,
    page: readonly [number, number, number],
    her: T.Vector3 = _eye,
  ) {
    const go = this.#calm ? 0 : dt;
    this.#t += go;
    this.#kit.time.value = this.#t;
    this.#high.value = page[1] * page[2];
    const { at: middle } = this.#data.square;
    const near = Math.hypot(cam.position.x - middle[0], cam.position.z - middle[1]) < SWIMS;
    for (const c of this.#cells) c.visible = near;
    for (const m of this.#inks)
      m.visible = (m.geometry.boundingSphere?.distanceToPoint(cam.position) ?? 0) < DRAWN;
    if (go) {
      if (near) this.#swim();
      this.#dna.rotation.y = this.#t * 0.22;
      // Twice and a rest, as a heart does.
      const k = (this.#t * PULSE) % 1;
      const hit = (from: number) => Math.exp(-(((k - from) / 0.07) ** 2));
      this.#beat.value.w = 0.045 * hit(0.12) + 0.03 * hit(0.34);
      const { white } = this.#data;
      this.#white.position.y = this.#membrane.position.y = white[1] + 0.07 * Math.sin(this.#t * 1.1);
      this.#membrane.rotation.y = 0.12 * Math.sin(this.#t * 0.5);
    }
    const bone = this.#boneAt(her.x, her.z);
    const { lit } = this.#under;
    if (bone && bone !== this.#under.bone.value) {
      this.#under.bone.value = bone;
      lit.value = this.#calm ? 1 : Math.min(lit.value, 0.25);
      this.#bone.write(this.#data.plate.names[bone - 1] ?? "", "rtl");
    }
    lit.value += ((bone ? 1 : 0) - lit.value) * (this.#calm ? 1 : 1 - Math.exp(-dt * 7));
    this.#bone.shown = bone > 0;
    const wide = [page[0], page[1]] as const;
    this.#bone.step(dt, new T.Vector3(her.x, her.y + OVER, her.z), cam, wide, this.#calm);
    for (const { words, at, to } of this.#names) {
      const far = Math.hypot(at.x - her.x, at.z - her.z);
      const ahead = at.clone().project(cam);
      words.shown =
        !bone &&
        far < (to ? READ : BY) &&
        (!to || Math.hypot(to[0] - her.x, to[1] - her.z) > HERE) &&
        ahead.z < 1 &&
        Math.abs(ahead.x) < 1 &&
        Math.abs(ahead.y) < 0.95;
      words.step(dt, at, cam, wide, this.#calm);
    }
  }
  dispose() {
    for (const { words } of this.#names) words.dispose();
    this.#bone.dispose();
    this.#map.dispose();
    letGo(this.group);
  }
}
