// Saves the paintings of a country for the globe as sharp as they were painted: a phone with 3 pixels for each one of the page
// shows them at their own size, or smaller. Run it after globe-lands.mjs, which makes the face, the shadow and the edge.
//
//   node packages/world/model/globe-paintings.mjs SHARP PAINTED NAME=ID…
//   ONLY=near,ground before it makes only these.
//
// SHARP is a folder where the package sharp is installed. PAINTED/ID has far.png, far-up.png, near-l.png, near-r.png and ground.png.
// The result is far.avif, far-up.avif, near.avif and ground.avif in packages/world/assets/town/globe-NAME/.
import { rmSync } from "node:fs";
import { createRequire } from "node:module";
import { bank, soft } from "./globe-plants.mjs";

const [, , SHARP, PAINTED, ...names] = process.argv;
const sharp = createRequire(`${SHARP}/here.js`)("sharp");
/** What is near is never shown higher than this. */
const NEAR = 1000;
const only = process.env.ONLY?.split(",");
for (const [name, id] of names.map((n) => n.split("="))) {
  const out = new URL(`../assets/town/globe-${name}/`, import.meta.url).pathname;
  const from = (what) => sharp(`${PAINTED}/${id}/${what}.png`);
  const save = async (what, image, quality) => {
    if (only && !only.includes(what)) return 0;
    const { size } = await image
      .avif({ quality, effort: 6, chromaSubsampling: "4:2:0" })
      .toFile(`${out}${what}.avif`);
    rmSync(`${out}${what}.webp`, { force: true });
    return Math.round(size / 1024);
  };
  const [l, r] = await Promise.all(["near-l", "near-r"].map((n) => from(n).metadata()));
  const k = NEAR / Math.max(l.height, r.height);
  const w = Math.round(Math.max(l.width, r.width) * k);
  const side = async (n, { width, height }, left) => {
    const size = [width * k, height * k].map(Math.round);
    const { data } = await from(n)
      .ensureAlpha()
      .resize(size[0], size[1], { kernel: "lanczos3" })
      .raw()
      .toBuffer({ resolveWithObject: true });
    const grows = Buffer.from(bank(data, size[0], size[1], left, id));
    const raw = { width: size[0], height: size[1], channels: 4 };
    const input = await sharp(data, { raw })
      .composite([{ input: grows }])
      .png()
      .toBuffer();
    return { input, left: left ? 0 : 2 * w - size[0], top: NEAR - size[1] };
  };
  const both = await sharp({ create: { width: 2 * w, height: NEAR, channels: 4, background: "#0000" } })
    .composite([await side("near-l", l, true), await side("near-r", r, false)])
    .png()
    .toBuffer();
  const sizes = await Promise.all([
    save("far", from("far").resize(2560, null, { kernel: "lanczos3" }), 46),
    save("far-up", from("far-up").resize(1440, null, { kernel: "lanczos3" }), 46),
    soft(sharp, both, `${out}near.avif`, 50).then((size) => Math.round(size / 1024)),
    save("ground", from("ground").resize(900, null, { kernel: "lanczos3" }), 46),
  ]);
  console.log(name, sizes.join(" + "), "KB, a side is", (w / NEAR).toFixed(3), "of its height wide");
}
