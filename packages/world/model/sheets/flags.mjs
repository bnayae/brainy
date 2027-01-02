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
/** A star with so many points, as `M…Z`: its middle, how far its points are, and how deep it is cut. */
const star = (x, y, points, out, deep) =>
  `M${Array.from({ length: 2 * points }, (_, i) => {
    const a = (i * Math.PI) / points;
    const r = i % 2 ? out * deep : out;
    return `${(x + r * Math.sin(a)).toFixed(2)} ${(y - r * Math.cos(a)).toFixed(2)}`;
  }).join("L")}Z`;
/** The flag of Britain in the corner, 480 x 240. */
const union = (red) =>
  `<clipPath id="u"><path d="M0 0h480v240H0z"/></clipPath><clipPath id="t"><path d="M240 120h240v120zv120H0zH0V0zV0h240z"/></clipPath><g clip-path="url(#u)"><path d="M0 0L480 240M480 0L0 240" stroke="#fff" stroke-width="48"/><path d="M0 0L480 240M480 0L0 240" clip-path="url(#t)" stroke="${red}" stroke-width="32"/><path d="M240 0V240M0 120H480" stroke="#fff" stroke-width="80"/><path d="M240 0V240M0 120H480" stroke="${red}" stroke-width="48"/></g>`;
const FLAGS = {
  // Three to two: the eagle stays as it is, and the bands go on.
  egypt: [
    720,
    `<path fill="#fff" d="M0 0h720v480H0z"/><g transform="translate(40,0)">${inside("eg")}</g>${band(0, "#ce1126")}${band(320, "#000001")}<path fill="#fff" d="M0 160h200v160H0zM520 160h200v160H520z"/>`,
  ],
  // Nineteen to ten, with thirteen stripes and fifty stars.
  usa: [
    912,
    `<path fill="#fff" d="M0 0h912v480H0z"/><path fill="#b31942" d="${[0, 2, 4, 6, 8, 10, 12].map((i) => `M0 ${((i * 480) / 13).toFixed(2)}h912v36.93H0z`).join("")}"/><path fill="#0a3161" d="M0 0h364.8v258.46H0z"/><path fill="#fff" d="${Array.from({ length: 9 }, (_, j) => Array.from({ length: j % 2 ? 5 : 6 }, (_, i) => star((2 * i + 1 + (j % 2)) * 30.4, (j + 1) * 25.85, 5, 14.78, 0.382)).join("")).join("")}"/>`,
  ],
  // Two to one: the white in the middle is a square.
  canada: [
    960,
    `<path fill="#d52b1e" d="M0 0h960v480H0z"/><path fill="#fff" d="M240 0h480v480H240z"/><g transform="translate(160,0)">${inside(
      "ca",
    )
      .replace(/<path fill="#fff"[^>]*>/, "")
      .replace(/M0 0h150.2v480H0zm489.9 0H640v480H489.9zM/, "M")}</g>`,
  ],
  // Seven to four: the eagle stays as it is, and the bands are wider.
  mexico: [
    840,
    `<path fill="#fff" d="M0 0h840v480H0z"/><g transform="translate(100,0)">${inside("mx")}</g><path fill="#fff" d="M280 0h48v480H280zM512 0h48v480H512z"/><path fill="#006847" d="M0 0h280v480H0z"/><path fill="#ce1126" d="M560 0h280v480H560z"/>`,
  ],
  // Two to one, and the sign stands in the middle of the first band.
  mongolia: [
    960,
    `<path fill="#da2032" d="M0 0h960v480H0z"/><path fill="#0066b3" d="M320 0h320v480H320z"/><g transform="translate(53.3,0)">${inside("mn").replace(/<path fill="#da2032" d="M0 0h640v480H0Z"\/>\s*<path fill="#0066b3"[^>]*>/, "")}</g>`,
  ],
  australia: [
    960,
    `<path fill="#012169" d="M0 0h960v480H0z"/>${union("#e4002b")}<path fill="#fff" d="${star(240, 360, 7, 72, 4 / 9)}${[
      [720, 400],
      [600, 210],
      [720, 80],
      [826.7, 178],
    ]
      .map(([x, y]) => star(x, y, 7, 34.3, 4 / 9))
      .join("")}${star(768, 260, 5, 20, 4 / 9)}"/>`,
  ],
  // As the law of 1902 measures it, in sixtieths of its height.
  newzealand: [
    960,
    `<path fill="#012169" d="M0 0h960v480H0z"/>${union("#c8102e")}<path fill="#c8102e" stroke="#fff" stroke-width="8" stroke-miterlimit="9" paint-order="stroke" d="${[
      [720, 96, 25.2],
      [720, 384, 29.4],
      [815, 178.6, 21],
      [609, 207.8, 25.2],
    ]
      .map(([x, y, r]) => star(x, y, 5, r, 0.382))
      .join("")}"/>`,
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
