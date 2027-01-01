// Collects shapes for the hall of skeletons, and writes them in the format of src/street/load.ts. Every point says where it
// is, which way it looks, its colour, and which of the paints of src/town/body/paint.ts it wears.
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import * as T from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { kinds } from "../../src/town/body/kinds.ts";

/** How wide the widest ink is, in metres (paint.ts). */
const WIDEST = 0.04;
/** The most light that a point keeps (paint.ts). It is kept as its root, so that the dark has as many steps as the eye sees. */
const MOST = 2.5;
const kept = (v) => 3 * Math.round(Math.sqrt(Math.min(1, Math.max(0, v) / MOST)) * 85);
/** In as few steps as the eye needs, because every step that is left out makes the file lighter. */
const byte = (v) => Math.max(-126, Math.min(126, 3 * Math.round(v * 42)));
const rough = (v) => Math.max(-126, Math.min(126, 9 * Math.round(v * 14)));

/** One group of shapes that is drawn, and left out of the picture, as one. */
class Group {
  points = [];
  looks = [];
  inks = [];
  tints = [];
  index = [];
  /** The triangles that have ink. They come first in the file, so that the ink draws only them. */
  inked = [];
  /**
   * What hall.py made and lit. Every point has its own colour, paint and ink, and `tag` says of which of the five bones it is
   * (src/town/body/bones.ts).
   */
  lit({ at, normal, tint, line, shine, paint, tag, index }) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(at, 3));
    g.setAttribute("normal", new T.BufferAttribute(normal, 3));
    g.setIndex(new T.BufferAttribute(index, 1));
    const ink = soft(g).array;
    const from = this.points.length / 4;
    for (let i = 0; i < line.length; i++) {
      const three = (v) => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
      this.points.push(...three(at), line[i]);
      this.looks.push(...three(normal).map(byte), paint[i]);
      this.inks.push(...three(ink).map(rough), tag[i]);
      this.tints.push(...three(tint).map(kept), Math.round(shine[i] * 255));
    }
    for (let i = 0; i < index.length; i += 3)
      (line[index[i]] ? this.inked : this.index).push(...[0, 1, 2].map((k) => index[i + k] + from));
    return this;
  }
  /** `line`: how wide its ink is, in metres. `look`: a tint, a paint and how much it shines. */
  add(g, { tint = "#ffffff", kind = "enamel", shine = 0, light = 0.6 }, line = 0.012) {
    const at = g.getAttribute("position");
    if (!g.index) g.setIndex(Array.from({ length: at.count }, (_, i) => i));
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    const look = g.getAttribute("normal");
    const ink = line ? soft(g) : look;
    const from = this.points.length / 4;
    const c = new T.Color().setStyle(tint, T.LinearSRGBColorSpace).toArray();
    const paint = kinds.indexOf(kind);
    if (paint < 0) throw new Error(`There is no paint ${kind}`);
    for (let i = 0; i < at.count; i++) {
      this.points.push(at.getX(i), at.getY(i), at.getZ(i), line);
      this.looks.push(byte(look.getX(i)), byte(look.getY(i)), byte(look.getZ(i)), paint);
      this.inks.push(byte(ink.getX(i)), byte(ink.getY(i)), byte(ink.getZ(i)), 0);
      this.tints.push(...c.map((v) => kept(v ** 2.2 * light)), Math.round(shine * 255));
    }
    for (const i of g.index.array) (line ? this.inked : this.index).push(i + from);
    return this;
  }
}
/** Which way the ink goes: corners that the light sees as sharp are one corner for it. */
function soft(g) {
  const bare = new T.BufferGeometry();
  bare.setAttribute("position", g.getAttribute("position").clone());
  bare.setIndex(g.index);
  const one = mergeVertices(bare, 1e-3);
  one.computeVertexNormals();
  const [at, n] = [one.getAttribute("position"), one.getAttribute("normal")];
  const key = (a, i) => [a.getX(i), a.getY(i), a.getZ(i)].map((v) => Math.round(v * 1e3)).join();
  const by = new Map(Array.from({ length: at.count }, (_, i) => [key(at, i), i]));
  const own = g.getAttribute("position");
  const out = new Float32Array(own.count * 3);
  for (let i = 0; i < own.count; i++) {
    const k = by.get(key(own, i)) ?? 0;
    out.set([n.getX(k), n.getY(k), n.getZ(k)], i * 3);
  }
  return new T.BufferAttribute(out, 3);
}

/**
 * Numbers as gzip likes them: the first of every point together, each as its step from the one before, and of a step its
 * lowest byte first. src/town/body/shapes.ts puts them back.
 */
export function tight(v, each) {
  const bytes = v.BYTES_PER_ELEMENT;
  const many = v.length / each;
  const out = new Uint8Array(v.length * bytes);
  for (let k = 0; k < each; k++)
    for (let i = 0, last = 0; i < many; i++) {
      const step = (v[i * each + k] - last) >>> 0;
      last = v[i * each + k];
      for (let b = 0; b < bytes; b++) out[(k * bytes + b) * many + i] = (step >>> (8 * b)) & 255;
    }
  return out;
}

export class Pack {
  #groups = new Map();
  /** More that goes into the file: names and arrays. */
  more = {};
  group(name) {
    if (!this.#groups.has(name)) this.#groups.set(name, new Group());
    return this.#groups.get(name);
  }
  write(file, said = {}) {
    const names = new Map([
      [Int8Array, "int8"],
      [Uint8Array, "uint8"],
      [Uint16Array, "uint16"],
      [Uint32Array, "uint32"],
    ]);
    const slots = [];
    const list = [...this.#groups].map(([name, g], i) => {
      const index = [...g.inked, ...g.index];
      const low = [0, 1, 2].map((k) => g.points.reduce((a, v, j) => (j % 4 === k ? Math.min(a, v) : a), 1e9));
      const high = [0, 1, 2].map((k) =>
        g.points.reduce((a, v, j) => (j % 4 === k ? Math.max(a, v) : a), -1e9),
      );
      const size = high.map((v, k) => v - low[k] || 1);
      const many = g.points.length / 4;
      const point = Uint16Array.from(g.points, (v, j) =>
        j % 4 === 3
          ? Math.round((v / WIDEST) * 65535)
          : Math.min(65535, 4 * Math.round(((v - low[j % 4]) / size[j % 4]) * 16384)),
      );
      slots.push(
        [`P${i}`, tight(point, 4)],
        [`N${i}`, tight(Uint8Array.from(g.looks), 4)],
        // Most of it goes the way the light sees it, so only the difference is kept.
        [
          `K${i}`,
          tight(
            Uint8Array.from(g.inks, (v, j) => (j % 4 === 3 ? v : v - g.looks[j])),
            4,
          ),
        ],
        [`C${i}`, tight(Uint8Array.from(g.tints), 4)],
        [`I${i}`, tight((many > 65535 ? Uint32Array : Uint16Array).from(index), 3)],
      );
      console.log(
        `${name.padEnd(14)} ${String(many).padStart(6)} points ${String(index.length / 3).padStart(6)} triangles, ${g.inked.length / 3} with ink`,
      );
      const round = (v) => v.map((a) => Math.round(a * 1e5) / 1e5);
      return {
        name,
        ink: g.inked.length,
        points: many,
        index: index.length,
        low: round(low),
        size: round(size),
      };
    });
    slots.push(...Object.entries(this.more));
    const head = { groups: list, ...said };
    let at = 0;
    for (const [key, v] of slots) {
      head[key] = { at, type: names.get(v.constructor), size: [v.length] };
      at += Math.ceil(v.byteLength / 4) * 4;
    }
    let text = JSON.stringify(head);
    text += " ".repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
    const long = Buffer.byteLength(text);
    const all = Buffer.alloc(4 + long + at);
    all.writeUInt32LE(long, 0);
    all.write(text, 4);
    for (const [key, v] of slots)
      Buffer.from(v.buffer, v.byteOffset, v.byteLength).copy(all, 4 + long + head[key].at);
    const packed = gzipSync(all, { level: 9 });
    writeFileSync(file, packed);
    console.log(`${file.split("/").at(-1)}: ${Math.round(packed.length / 1000)} KB`);
  }
}
