// Three woven wall panels: strips over laths, in a plain woven frame. Nobody's own pattern is copied. Each sheet is 256 x 448.
export const W = 256;
export const H = 448;
const [red, black, white, ochre, green, blue, ink] = [
  "#a3322a",
  "#2a211c",
  "#f3ead3",
  "#d79b3e",
  "#4c7a4a",
  "#2f6f86",
  "#241713",
];
export const defs = `
<linearGradient id="lit" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient>
<pattern id="weave" width="8" height="7" patternUnits="userSpaceOnUse"><path d="M0 6.4H8" stroke="#000" stroke-opacity=".34" stroke-width="1.3"/><path d="M0 1H8" stroke="#fff" stroke-opacity=".2" stroke-width="1"/><path d="M7.6 0V7" stroke="#000" stroke-opacity=".2" stroke-width=".9"/></pattern>
<filter id="hand" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".025" numOctaves="2" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G"/></filter>`;
const fill = (d, c = ink, edge = "") =>
  `<path d="${d}" fill="${c}"${edge ? ` stroke="${edge}" stroke-width="2.2"` : ""}/>`;
const line = (d, w = 2.4, c = ink) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const blob = (x, y, r, c, edge = ink) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"${edge ? ` stroke="${edge}" stroke-width="2.2"` : ""}/>`;
/** A plain band of crosses, one beside the other. */
const crosses = (y) =>
  Array.from({ length: 14 }, (_, i) => {
    const x = 31 + i * 15;
    return line(`M${x - 5} ${y - 5}l10 10M${x + 5} ${y - 5}l-10 10`, 3.2, [white, ochre][i % 2]);
  }).join("");
const sheet = (inner) => `<g filter="url(#hand)" stroke-linecap="round" stroke-linejoin="round">
${fill("M12 12H244V428H12Z", red, ink)}${fill("M22 22H234V62H22Z", black)}${fill("M22 378H234V418H22Z", black)}${crosses(42)}${crosses(398)}
${inner}${line("M22 66H234V374H22Z", 6, ochre)}</g>
<path d="M12 12H244V428H12Z" fill="url(#weave)"/><path d="M12 12H244V428H12Z" fill="url(#lit)"/>`;
const waves = (y, c = white) => {
  let d = `M26 ${y}`;
  for (let x = 26; x < 216; x += 20) d += "q5 -8 10 0t10 0";
  return line(d, 2.4, c);
};
const star = (x, y, r) =>
  fill(
    `M${x} ${y - r}L${x + r * 0.3} ${y - r * 0.3}L${x + r} ${y}L${x + r * 0.3} ${y + r * 0.3}L${x} ${y + r}L${x - r * 0.3} ${y + r * 0.3}L${x - r} ${y}L${x - r * 0.3} ${y - r * 0.3}Z`,
    white,
  );
// 1. by the stars, in a boat with two hulls
const over = `${fill("M22 66H234V374H22Z", "#1f3350")}${fill("M22 258H234V374H22Z", blue)}
${[
  [52, 96, 9],
  [92, 124, 6],
  [66, 158, 5],
  [150, 88, 7],
  [196, 104, 10],
  [214, 146, 5],
  [180, 136, 4],
  [118, 90, 4],
  [44, 206, 6],
  [212, 196, 7],
]
  .map(([x, y, r]) => star(x, y, r))
  .join("")}
${[276, 346, 364].map((y) => waves(y, "#bfe0e0")).join("")}
${line("M128 296V120", 5, "#8a5230")}${fill("M132 126C176 150 190 208 186 268L132 276Z", ochre, ink)}${line("M134 160C154 166 170 180 180 196M134 200C156 204 172 216 186 232M134 240C154 242 172 250 186 262", 2, "#8a5230")}${fill("M124 134C98 160 84 214 84 266L124 274Z", "#edc477", ink)}
${fill("M52 284C96 296 186 296 228 282C222 306 200 312 146 312S62 306 52 284Z", "#532c1b", ink)}${fill("M52 290H204V300H52Z", "#c98a4f", ink)}${[74, 106, 158, 188].map((x, i) => `${fill(`M${x - 9} 290C${x - 9} 268 ${x + 9} 268 ${x + 9} 290Z`, [red, green, white, ochre][i], ink)}${blob(x, 264, 7, "#8a5a3c")}`).join("")}
${fill("M34 300C78 314 172 314 222 298C214 326 190 334 128 334S46 328 34 300Z", "#7a4328", ink)}${line("M52 314C96 322 168 322 208 312", 2.2, ochre)}`;
// 2. one agreement, written twice
const paper = (x, y, a, mark) =>
  `<g transform="translate(${x},${y}) rotate(${a})">${fill("M-42 -58H42V58H-42Z", white, ink)}${[
    -44, -32, -20, -8, 4,
  ]
    .map((v, i) => line(`M-32 ${v}H${[30, 22, 32, 26, 12][i]}`, 2.4, mark))
    .join(
      "",
    )}${line("M-30 26c6 -12 9 6 14 -5s9 5 15 -3M6 26c6 -11 9 6 14 -5M-30 42c6 -11 9 6 14 -5M-4 42c6 -12 9 6 14 -5s8 4 12 -3", 2.2, mark)}</g>`;
const treaty = `${fill("M22 66H234V212H22Z", "#a8d2d6")}${fill("M22 158C54 130 86 126 112 150C140 120 196 118 234 148V176H22Z", green)}${fill("M22 172H234V214H22Z", blue)}${[184, 200].map((y) => waves(y)).join("")}
${line("M176 180V96", 3.4)}${fill("M180 100C198 112 202 138 198 160L180 164Z", white, ink)}${fill("M172 108C156 122 150 142 150 160L172 164Z", white, ink)}${fill("M146 174H208C204 190 152 190 146 174Z", "#7a4328", ink)}
${fill("M22 212H234V374H22Z", "#b5763f")}${fill("M22 212H234V222H22Z", "#d79a58")}${line("M22 222H234M22 318H234", 1.8, "#7d4a26")}
${paper(78, 290, -5, "#54402f")}${paper(168, 288, 5, red)}
${fill("M110 352H140L146 372H104Z", "#37505c", ink)}${fill("M116 342H134V353H116Z", "#4d6a77", ink)}${fill("M126 346C122 318 120 282 126 244C138 274 138 314 130 344Z", ochre, ink)}${line("M128 344C126 312 126 284 127 256", 1.8, "#7d5a22")}`;
// 3. a long roll of names, and women who bring it
const vote = `${fill("M22 66H234V374H22Z", "#e8cf9c")}${fill("M22 66H234V250H22Z", "#c8a36c")}${[40, 86, 156, 202].map((x) => `${fill(`M${x - 8} 96H${x + 8}V250H${x - 8}Z`, white, ink)}${fill(`M${x - 13} 86H${x + 13}V98H${x - 13}Z`, white, ink)}`).join("")}${fill("M22 70H234V86H22Z", "#8a5230", ink)}
${fill("M102 132a19 19 0 0 1 38 0V176H102Z", "#bfe0e0", ink)}${line("M121 114V176M102 146H140", 2)}
${[
  [62, 246, red],
  [120, 240, green],
  [178, 246, blue],
]
  .map(
    ([x, y, c]) =>
      `${fill(`M${x - 11} ${y - 38}H${x + 11}L${x + 27} ${y + 50}H${x - 27}Z`, c, ink)}${fill(`M${x - 13} ${y - 40}C${x - 24} ${y - 22} ${x - 22} ${y - 8} ${x - 16} ${y + 2}L${x + 16} ${y + 2}C${x + 22} ${y - 8} ${x + 24} ${y - 22} ${x + 13} ${y - 40}Z`, c, ink)}${blob(x, y - 52, 11, x === 120 ? "#8a5a3c" : "#e7b78f")}${fill(`M${x - 11} ${y - 59}V${y - 70}H${x + 11}V${y - 59}Z`, "#edc477", ink)}${line(`M${x - 10} ${y - 62}H${x + 10}`, 4, red)}${line(`M${x - 20} ${y - 58}H${x + 20}`, 5)}${line(`M${x - 19} ${y - 59}H${x + 19}`, 2.4, "#edc477")}`,
  )
  .join("")}
${fill("M36 250H206V300C206 322 180 332 150 332H92C72 332 60 340 62 352C64 364 84 368 104 366H226V374H30V300Z", white, ink)}
${[264, 276, 288, 300]
  .map((y, i) =>
    line(
      `M50 ${y}c7 -10 10 5 16 -4s10 4 17 -3M100 ${y}c7 -10 10 5 16 -4s9 4 14 -3M148 ${y}c7 -10 10 5 16 -4s${8 + i} 4 15 -3`,
      2,
      i % 2 ? "#54402f" : blue,
    ),
  )
  .join(
    "",
  )}${line("M74 320c7 -9 10 5 16 -4s10 4 17 -3M126 320c7 -9 10 5 16 -4", 2, "#54402f")}${line("M92 350H214", 2, "#9a8568")}`;
export const sheets = [over, treaty, vote].map(sheet);
