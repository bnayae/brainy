// Draws the flags that have a picture on them, from flag-icons (MIT, see apps/web/src/about/credits.ts).
//
//   node packages/world/model/sheets/flags.mjs SHARP ICONS
//
// SHARP is a folder where the package sharp is installed, and ICONS is the package flag-icons. The others are drawn in
// packages/world/src/town/globe/tour/flags.ts. The result is packages/world/assets/town/flags/NAME.avif, 256 high.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const [, , SHARP, ICONS] = process.argv;
const sharp = createRequire(`${SHARP}/here.js`)("sharp");
const inside = (id) =>
  readFileSync(`${ICONS}/flags/4x3/${id}.svg`, "utf8")
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "");
const band = (y, c) => `<path fill="${c}" d="M0 ${y}h720v160H0z"/>`;
const FLAGS = {
  // Three to two: the eagle stays as it is, and the bands go on.
  egypt: [
    720,
    `<path fill="#fff" d="M0 0h720v480H0z"/><g transform="translate(40,0)">${inside("eg")}</g>${band(0, "#ce1126")}${band(320, "#000001")}<path fill="#fff" d="M0 160h200v160H0zM520 160h200v160H520z"/>`,
  ],
  // Ten to seven: the green goes on at both sides.
  brazil: [
    686,
    `<path fill="#229e45" d="M0 0h686v480H0z"/><g transform="translate(23,0)">${inside("br")}</g>`,
  ],
};
for (const [name, [wide, drawn]] of Object.entries(FLAGS)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${wide * 2}" height="960" viewBox="0 0 ${wide} 480">${drawn}</svg>`;
  const out = new URL(`../../assets/town/flags/${name}.avif`, import.meta.url).pathname;
  const { size } = await sharp(Buffer.from(svg))
    .resize({ height: 256, kernel: "lanczos3" })
    .flatten()
    .avif({ quality: 70, effort: 7, chromaSubsampling: "4:4:4" })
    .toFile(out);
  console.log(name, size);
}
