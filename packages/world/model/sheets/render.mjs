// Draws the sheets on which a country's history hangs (packages/world/src/town/globe/tour), three side by side.
//
//   node packages/world/model/sheets/render.mjs SHARP NAME…
//
// SHARP is a folder where the package sharp is installed. NAME is a country here: egypt, japan, iceland, tanzania, brazil.
// Each sheet is an SVG of 256 x 448. The result is packages/world/assets/town/globe-NAME/sheets.avif, 960 x 560.
import { createRequire } from "node:module";

const [, , SHARP, ...names] = process.argv;
const sharp = createRequire(`${SHARP}/here.js`)("sharp");
const LARGER = 3;
for (const name of names) {
  const { W, H, defs, sheets } = await import(`./${name}.mjs`);
  const all = sheets.map((s, i) => `<g transform="translate(${i * W},0)">${s}</g>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 3 * LARGER}" height="${H * LARGER}" viewBox="0 0 ${W * 3} ${H}"><defs>${defs}</defs>${all}</svg>`;
  const large = await sharp(Buffer.from(svg), { unlimited: true }).png().toBuffer();
  const out = new URL(`../../assets/town/globe-${name}/sheets.avif`, import.meta.url).pathname;
  const { size } = await sharp(large)
    .resize(960, 560, { kernel: "lanczos3" })
    .avif({ quality: 58, effort: 7, chromaSubsampling: "4:2:0" })
    .toFile(out);
  console.log(name, size);
}
