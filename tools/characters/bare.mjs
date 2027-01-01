// Takes out of a character's file what nobody reads: every move is made by the app (packages/world/src/characters/motion.ts),
// so the idle, the walk and the run that come with the skeleton only weigh. Shape, pictures and bones stay, bit by bit.
//   node tools/characters/bare.mjs packages/world/assets/characters/*.glb
import { readFileSync, writeFileSync } from "node:fs";

const four = (n) => (n + 3) & ~3;

/** The same file without its moves, and without the numbers and bytes that only they used. */
export function bare(file) {
  const long = file.readUInt32LE(12);
  const json = JSON.parse(file.toString("utf8", 20, 20 + long));
  const bytes = file.subarray(28 + long, 28 + long + file.readUInt32LE(20 + long));
  delete json.animations;

  // Numbers that a shape or a skeleton still asks for, in a new order.
  const numbers = new Map();
  const number = (i) => {
    if (i === undefined) return i;
    if (!numbers.has(i)) numbers.set(i, numbers.size);
    return numbers.get(i);
  };
  const all = (o) => Object.fromEntries(Object.entries(o).map(([k, i]) => [k, number(i)]));
  for (const { primitives } of json.meshes)
    for (const p of primitives) {
      p.attributes = all(p.attributes);
      if (p.indices !== undefined) p.indices = number(p.indices);
      if (p.targets) p.targets = p.targets.map(all);
    }
  for (const s of json.skins ?? []) s.inverseBindMatrices = number(s.inverseBindMatrices);
  json.accessors = [...numbers.keys()].map((i) => json.accessors[i]);

  // And the bytes behind them, one after another.
  const views = new Map();
  const view = (i) => {
    if (!views.has(i)) views.set(i, views.size);
    return views.get(i);
  };
  for (const a of json.accessors) {
    if (a.sparse) throw new Error("Numbers with holes aren't read here");
    a.bufferView = view(a.bufferView);
    // What is so anyway needs no words.
    if (!a.byteOffset) delete a.byteOffset;
    if (!a.normalized) delete a.normalized;
  }
  for (const i of json.images ?? []) i.bufferView = view(i.bufferView);
  const parts = [];
  let at = 0;
  json.bufferViews = [...views.keys()].map((i) => {
    const v = json.bufferViews[i];
    // Packed ones lie in the file, and say where they would be if they weren't.
    const lies = v.extensions?.EXT_meshopt_compression ?? v;
    if (lies.buffer !== 0) throw new Error("Bytes that aren't in the file");
    const from = lies.byteOffset ?? 0;
    parts.push(
      bytes.subarray(from, from + lies.byteLength),
      Buffer.alloc(four(lies.byteLength) - lies.byteLength),
    );
    lies.byteOffset = at;
    at += four(lies.byteLength);
    return v;
  });
  json.buffers[0].byteLength = at;

  const words = Buffer.from(JSON.stringify(json));
  const head = Buffer.alloc(20);
  const size = four(words.length);
  file.copy(head, 0, 0, 20);
  head.writeUInt32LE(28 + size + at, 8);
  head.writeUInt32LE(size, 12);
  const mid = Buffer.alloc(8);
  mid.writeUInt32LE(at, 0);
  mid.write("BIN\0", 4, "latin1");
  return Buffer.concat([head, words, Buffer.alloc(size - words.length, " "), mid, ...parts]);
}

if (process.argv[1]?.endsWith("bare.mjs"))
  for (const path of process.argv.slice(2)) {
    const before = readFileSync(path);
    const after = bare(before);
    writeFileSync(path, after);
    console.log(`${path}: ${Math.round(before.length / 1024)} -> ${Math.round(after.length / 1024)} KB`);
  }
