// Three cloths of woven silk, which are called lamba, over a pole. Each sheet is 256 x 448.
export const W = 256;
export const H = 448;
const [red, gold, green, plum, cream, ink] = [
  "#b3312c",
  "#e8ac35",
  "#2f7a56",
  "#6a2f4f",
  "#f4e4bd",
  "#2a1714",
];
export const defs = `
<linearGradient id="sheen" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".14" stop-color="#fff" stop-opacity=".16"/><stop offset=".3" stop-color="#000" stop-opacity=".08"/><stop offset=".52" stop-color="#fff" stop-opacity=".2"/><stop offset=".74" stop-color="#000" stop-opacity=".12"/><stop offset=".88" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient>
<filter id="woven" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="g"/><feTurbulence type="fractalNoise" baseFrequency=".03 .7" numOctaves="2" seed="9" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 .1 0 0 0 0 .05 0 0 0 0 .04 1.3 0 0 0 -.56" result="d"/><feComposite in="d" in2="g" operator="in" result="e"/><feMerge><feMergeNode in="g"/><feMergeNode in="e"/></feMerge></filter>`;
const fill = (d, c = ink, edge = "") =>
  `<path d="${d}" fill="${c}"${edge ? ` stroke="${edge}" stroke-width="2.2"` : ""}/>`;
const line = (d, w = 2.4, c = ink) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
/** Small diamonds that run across, as a loom makes them. */
const diamonds = (y, a, b) =>
  Array.from({ length: 11 }, (_, i) => {
    const x = 28 + i * 20;
    return `${fill(`M${x} ${y - 9}l9 9l-9 9l-9 -9Z`, a)}${fill(`M${x} ${y - 4}l4 4l-4 4l-4 -4Z`, b)}`;
  }).join("");
const stripes = (y, colours) =>
  colours
    .map(([c, h], i) => {
      const from = y + colours.slice(0, i).reduce((sum, [, k]) => sum + k, 0);
      return `<path d="M16 ${from}H240V${from + h + 0.6}H16Z" fill="${c}"/>`;
    })
    .join("");
const sheet = (
  inner,
) => `<path d="M2 16H254" stroke="#4f2f19" stroke-width="11" stroke-linecap="round"/><path d="M4 13H252" stroke="#a87040" stroke-width="4" stroke-linecap="round"/>
<g filter="url(#woven)" stroke-linecap="round" stroke-linejoin="round"><path d="M16 12H240V418H16Z" fill="${red}"/>${stripes(
  20,
  [
    [plum, 8],
    [gold, 4],
    [green, 10],
    [gold, 4],
    [red, 26],
    [gold, 4],
    [plum, 6],
  ],
)}${diamonds(60, gold, plum)}
<path d="M16 82H240V346H16Z" fill="${cream}"/>${inner}${stripes(346, [
  [plum, 6],
  [gold, 4],
  [red, 26],
  [gold, 4],
  [green, 10],
  [gold, 4],
  [plum, 8],
  [red, 10],
])}${diamonds(369, gold, green)}</g>
<path d="M16 12H240V418H16Z" fill="url(#sheen)"/>${Array.from({ length: 28 }, (_, i) => line(`M${20 + i * 8} 418q${i % 2 ? 2 : -2} 10 ${i % 3} 20`, 2.4, [red, gold, plum, green][i % 4])).join("")}`;
const waves = (y, c = cream) => {
  let d = `M20 ${y}`;
  for (let x = 20; x < 226; x += 18) d += "q4.5 -7 9 0t9 0";
  return line(d, 2.2, c);
};
// 1. over the sea, in a boat with an arm beside it
const over = `${fill("M16 82H240V210H16Z", "#f0bf62")}${fill("M128 112a26 26 0 1 0 .1 0Z", red)}${fill("M16 210H240V346H16Z", "#2b7f8c")}${fill("M150 210C168 186 196 180 214 192C226 186 236 190 240 194V210Z", green)}
${[230, 250, 318, 336].map((y) => waves(y)).join("")}
${line("M118 290V150", 4.6)}${fill("M120 152C176 168 196 214 190 268L120 274Z", cream, ink)}${line("M126 190C150 196 172 212 188 232M124 232C148 232 170 240 190 252", 2, red)}${fill("M114 160C86 182 70 220 68 262L114 270Z", "#e9cf94", ink)}
${fill("M46 276C86 290 168 290 210 272C204 300 184 310 128 310S54 302 46 276Z", "#6b3a22", ink)}${line("M62 292C100 300 156 300 198 288", 2.2, gold)}
${line("M92 288L64 326M150 290L122 328", 3.6, "#6b3a22")}${fill("M40 324C76 334 120 336 152 326C142 342 62 342 40 324Z", "#8a5230", ink)}
${[84, 150, 172].map((x, i) => `${fill(`M${x - 9} 284C${x - 9} 262 ${x + 9} 262 ${x + 9} 284Z`, [red, green, plum][i], ink)}${fill(`M${x - 6} 258a6.5 7 0 1 0 13 0a6.5 7 0 1 0 -13 0Z`, "#7d4a30", ink)}`).join("")}`;
// 2. a paper on a table, and a house of wood on the hill
const treaty = `${fill("M16 82H240V256H16Z", "#a9cfca")}${fill("M16 220C60 168 196 168 240 220V264H16Z", green)}
${fill("M88 196V150H168V196Z", "#8a5230", ink)}${fill("M76 152L128 88L180 152Z", "#5d3524", ink)}${line("M128 88L118 74M128 88L138 74", 3.4)}${line("M100 154V194M112 154V194M144 154V194M156 154V194", 1.8, "#c98a4f")}${fill("M120 196V166H136V196Z", ink)}${line("M92 140H164M104 124H152M116 108H140", 1.8, "#a86a42")}
${fill("M16 262H240V346H16Z", "#b5763f")}${fill("M16 262H240V272H16Z", "#d79a58")}${line("M16 272H240M16 310H240", 1.8, "#7d4a26")}
${fill("M62 278L156 270L170 330L66 338Z", cream, ink)}${line("M78 290L146 284M80 300L148 294M80 310L134 306", 2, "#6b4a3a")}${line("M84 326c6 -12 9 6 14 -5s9 5 15 -3M124 322c6 -11 9 6 14 -5s8 4 13 -3", 2.2, plum)}
${fill("M184 316H214L220 338H178Z", "#37505c", ink)}${fill("M190 304H208V316H190Z", "#4d6a77", ink)}${fill("M198 308C196 272 206 236 226 214C236 244 226 284 204 306Z", cream, ink)}${line("M200 306C204 274 212 244 224 222", 1.8, "#8d7a62")}`;
// 3. flags in the street
const flag = (x, y, s) =>
  `<g transform="translate(${x},${y}) scale(${s})">${line("M0 50V-30", 4, "#6b3a22")}${fill("M0 -30H16V6H0Z", "#fbf8ef")}${fill("M16 -30H50V-12H16Z", "#e0392f")}${fill("M16 -12H50V6H16Z", "#16803f")}${line("M0 -30H50V6H0Z", 2)}</g>`;
const free = `${fill("M16 82H240V346H16Z", "#f0bf62")}${Array.from({ length: 11 }, (_, i) => {
  const a = Math.PI * (1 + (i + 0.5) / 11);
  const p = (r, d) => `${(128 + r * Math.cos(a + d)).toFixed(1)} ${(206 + r * Math.sin(a + d)).toFixed(1)}`;
  return fill(
    `M${p(34, -0.1)}L${p(i % 2 ? 84 : 108, -0.07)}L${p(i % 2 ? 84 : 108, 0.07)}L${p(34, 0.1)}Z`,
    i % 2 ? "#e58a38" : cream,
  );
}).join("")}${fill("M98 206a30 30 0 0 1 60 0Z", red)}
${[
  [20, 168, 42, 92, "#c9683f"],
  [64, 184, 40, 76, cream],
  [152, 184, 40, 76, "#d98a54"],
  [194, 168, 44, 92, cream],
]
  .map(
    ([x, y, w, h, c]) =>
      `${fill(`M${x} ${y}h${w}v${h}h${-w}Z`, c, ink)}${fill(`M${x - 5} ${y}L${x + w / 2} ${y - 24}L${x + w + 5} ${y}Z`, "#7d3a2a", ink)}${fill(`M${x + 8} ${y + 14}h9v16h-9ZM${x + w - 17} ${y + 14}h9v16h-9Z`)}`,
  )
  .join("")}
${fill("M16 258H240V346H16Z", "#b5763f")}${flag(46, 270, 1)}${flag(110, 262, 1.12)}${flag(182, 270, 1)}
${[
  [44, 340, red],
  [76, 334, green],
  [108, 340, plum],
  [144, 334, gold],
  [180, 340, green],
  [212, 334, red],
]
  .map(
    ([x, y, c]) =>
      `${fill(`M${x - 15} 346V${y - 18}C${x - 14} ${y - 32} ${x + 14} ${y - 32} ${x + 15} ${y - 18}V346Z`, c, ink)}${line(`M${x - 13} ${y - 22}L${x + 12} ${y - 4}`, 3, cream)}${fill(`M${x - 8} ${y - 38}a8.5 9 0 1 0 17 0a8.5 9 0 1 0 -17 0Z`, "#7d4a30", ink)}${fill(`M${x - 9} ${y - 39}C${x - 10} ${y - 54} ${x + 11} ${y - 54} ${x + 10} ${y - 39}C${x + 4} ${y - 45} ${x - 3} ${y - 45} ${x - 9} ${y - 39}Z`)}`,
  )
  .join("")}`;
export const sheets = [over, treaty, free].map(sheet);
