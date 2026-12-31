import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  type Texture,
  Vector3,
} from "three";
import type { Files } from "../../ahead";
import { Court, type CourtPaint, type CourtShapes, type GroundMap } from "../court";
import { type Blob3D, bytes, unpack } from "../load";
import type { Quality } from "../quality";
import { Pictures, type Place } from "./place";

const maps = ["near", "ground", "far", "decal"] as const;
type MapName = (typeof maps)[number];
/** How much farther the black copies stand that draw a line around the trees. */
const FARTHER = 1.04;

export interface Baked {
  /** The body of the street with its houses: made by packages/world/model/street.py. */
  street: string;
  /** How it is painted: made by packages/world/model/pack.py. */
  maps: {
    near: string;
    ground: string;
    far: string;
    decal: string;
    /** The sky alone, or null when there is only paper. */
    sky: string | null;
    /** The sky with the far neighbourhood in it, for the light level. */
    skyFar: string;
  };
  air: { color: string; far: number };
  /** The paint on the ground. */
  court: { paint: CourtPaint; shapes: CourtShapes; map: GroundMap };
}

/** A street whose light was printed on it beforehand, as a drawing: white, with black lines around the trees. */
export class BakedPlace implements Place {
  readonly size = 5_400_000;
  readonly files: Files;
  readonly group = new Group();
  readonly air: Baked["air"];
  #o: Baked;
  #pictures: Pictures;
  #signal: AbortSignal;
  #blob!: Blob3D;
  #sky!: Mesh<BufferGeometry, MeshBasicMaterial>;
  #meshes = {} as Record<MapName, Mesh<BufferGeometry, MeshBasicMaterial>>;
  #court!: Court;
  #bark!: Mesh<BufferGeometry, MeshBasicMaterial>;
  #leaves: Mesh<BufferGeometry, MeshBasicMaterial>[] = [];
  /** Black copies a little behind the trees: only their edge is seen, like a line around them. */
  #behind: Mesh[] = [];
  #count?: (n: number) => void;

  constructor(options: Baked, signal: AbortSignal) {
    this.#o = options;
    // Without the one of the two skies that depends on the level.
    const { near, ground, far, decal } = options.maps;
    this.files = [options.street, near, ground, far, decal];
    this.air = options.air;
    this.#signal = signal;
    this.#pictures = new Pictures(signal);
  }
  async load(count: (n: number) => void) {
    this.#count = count;
    this.#blob = unpack(await bytes(this.#o.street, count, this.#signal));
    for (const name of maps) {
      const g = this.#geometry(name);
      g.setAttribute("uv", new BufferAttribute(this.#blob[`${name}U`] as Uint16Array, 2, true));
      g.setIndex(new BufferAttribute(this.#blob[`${name}I`] as Uint16Array, 1));
      const m = new Mesh(g, new MeshBasicMaterial({ transparent: name === "decal", fog: name === "far" }));
      if (name === "decal") {
        m.material.depthWrite = false;
        m.material.polygonOffset = true;
        m.material.polygonOffsetFactor = -1;
        m.renderOrder = 1;
      }
      this.#meshes[name] = m;
      this.group.add(m);
      this.#put(m, name);
    }
    const { paint, shapes, map } = this.#o.court;
    this.#court = new Court(shapes, map, paint);
    this.group.add(...this.#court.meshes);
    const bark = this.#geometry("bark");
    bark.setIndex(new BufferAttribute(this.#blob.barkI as Uint32Array, 1));
    this.#bark = new Mesh(bark, new MeshBasicMaterial());
    this.#put(this.#bark, "bark");
    this.group.add(this.#bark);
    this.#sky = new Mesh(dome(), new MeshBasicMaterial({ fog: false, depthWrite: false }));
    this.#sky.renderOrder = -1;
    this.group.add(this.#sky);
  }
  async dress(q: Quality) {
    const f = this.#o.maps;
    const want: Record<string, readonly [string, number] | null> = {
      near: [f.near, q.map],
      ground: [f.ground, q.map],
      decal: [f.decal, q.map],
      far: q.far ? [f.far, 2048] : null,
      sky: q.far ? f.sky && [f.sky, 4096] : [f.skyFar, 4096],
    } as Record<string, [string, number] | null>;
    const got = Object.fromEntries(
      await Promise.all(
        Object.entries(want).map(
          async ([name, w]) => [name, w && (await this.#pictures.get(...w, this.#count))] as const,
        ),
      ),
    );
    if (this.#signal.aborted) return;
    const wear = (m: Mesh<BufferGeometry, MeshBasicMaterial>, map: Texture | null) => {
      m.visible = !!map;
      if (!!m.material.map !== !!map) m.material.needsUpdate = true;
      m.material.map = map;
    };
    for (const name of maps) wear(this.#meshes[name], got[name] ?? null);
    wear(this.#sky, got.sky ?? null);
    this.#court.dress(got.ground as Texture);
    this.#grow(q.leaves, q.leafSize);
    this.#pictures.keep(Object.values(want).filter((w) => w !== null));
  }
  open() {}
  step() {}
  follow(eye: Vector3) {
    this.#sky.position.copy(eye);
    // A little bigger around the eye: the same place on the screen, only farther.
    for (const m of this.#behind) {
      m.position.copy(m.userData.from as Vector3).lerp(eye, 1 - FARTHER);
      m.updateMatrix();
    }
  }
  dispose() {
    this.#court?.dispose();
    this.#pictures.dispose();
  }
  #geometry(name: string) {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(this.#blob[`${name}P`] as Int16Array, 4));
    return g;
  }
  #put(m: Mesh, name: string) {
    const how = this.#blob[name] as { scale: number; move: [number, number, number] };
    m.position.set(...how.move);
    m.scale.setScalar(how.scale);
    m.frustumCulled = false;
    m.updateMatrix();
    m.matrixAutoUpdate = false;
  }
  /** Fewer leaves, each a little bigger, so that a tree keeps its shape. */
  #grow(share: number, size: number) {
    const p = this.#blob.leafP as Int16Array;
    const n = Math.floor((p.length / 16) * share);
    const xyz = new Int16Array(n * 16);
    const rgb = new Uint8Array(n * 16);
    const index = new Uint32Array(n * 6);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        let mid = 0;
        for (let v = 0; v < 4; v++) mid += (p[i * 16 + v * 4 + k] as number) / 4;
        for (let v = 0; v < 4; v++)
          xyz[i * 16 + v * 4 + k] = clamp(
            mid + ((p[i * 16 + v * 4 + k] as number) - mid) * size,
            -32767,
            32767,
          );
      }
      // Here and there a leaf is ink.
      rgb.fill((i * 7919) % 100 < 5 ? 40 : 255, i * 16, i * 16 + 16);
      index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    }
    for (const old of [...this.#leaves, ...this.#behind]) this.group.remove(old);
    this.#leaves[0]?.geometry.dispose();
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(xyz, 4));
    g.setAttribute("color", new BufferAttribute(rgb, 4, true));
    g.setIndex(new BufferAttribute(index, 1));
    const leaves = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
    this.#put(leaves, "leaf");
    this.#leaves = [leaves];
    this.#behind = [];
    const black = new MeshBasicMaterial({ color: 0x111111, side: DoubleSide });
    for (const [name, geometry, moves] of [
      [
        "leaf",
        g,
        [
          [-0.05, -0.05],
          [0.05, 0.05],
        ],
      ],
      [
        "bark",
        this.#bark.geometry,
        [
          [-0.035, 0],
          [0.035, 0],
        ],
      ],
    ] as [string, BufferGeometry, [number, number][]][])
      for (const [x, y] of moves) {
        const m = new Mesh(geometry, black);
        this.#put(m, name);
        m.userData.from = m.position.clone().add(new Vector3(x, y, 0));
        m.scale.multiplyScalar(FARTHER);
        this.#behind.push(m);
      }
    this.group.add(...this.#leaves, ...this.#behind);
  }
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** The part of the sky that model/street.py drew: 200 degrees around, from 8 below to 60 above. */
function dome() {
  const across = 40;
  const up = 14;
  const xyz: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= up; j++)
    for (let i = 0; i <= across; i++) {
      const lon = ((-100 + (200 * i) / across) * Math.PI) / 180;
      const lat = ((-8 + (68 * j) / up) * Math.PI) / 180;
      xyz.push(
        Math.sin(lon) * Math.cos(lat) * 600,
        Math.sin(lat) * 600,
        -Math.cos(lon) * Math.cos(lat) * 600,
      );
      uv.push(i / across, j / up);
      if (i < across && j < up) {
        const k = j * (across + 1) + i;
        index.push(k, k + 1, k + across + 2, k, k + across + 2, k + across + 1);
      }
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(xyz), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}
