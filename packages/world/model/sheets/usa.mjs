// Three quilts on a line: every picture is cut out of cloth and sewn on. Each sheet is 256 x 448.
export const W = 256;
export const H = 448;
const cloths = ["#b5452f", "#e0a63c", "#3f6f8f", "#6f8f55", "#d9c9a4", "#8a4a63"];
export const defs = `
<filter id="cloth" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G" result="g"/><feTurbulence type="turbulence" baseFrequency=".5 .5" numOctaves="1" seed="4" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 .2 0 0 0 0 .14 0 0 0 0 .1 .55 0 0 0 -.06" result="d"/><feComposite in="d" in2="g" operator="in" result="e"/><feMerge><feMergeNode in="g"/><feMergeNode in="e"/></feMerge></filter>
<filter id="sewn" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="1.2" dy="2" stdDeviation="1.3" flood-color="#2b1a14" flood-opacity=".5"/></filter>
<linearGradient id="fold" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset=".18" stop-color="#fff" stop-opacity=".1"/><stop offset=".42" stop-color="#000" stop-opacity=".1"/><stop offset=".7" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>`;
/** A piece of cloth, with the thread that holds it. */
const patch = (d, c, thread = "#fff3dc") =>
  `<g filter="url(#sewn)"><path d="${d}" fill="${c}"/><path d="${d}" fill="none" stroke="${thread}" stroke-width="1.5" stroke-dasharray="5 4" opacity=".85"/></g>`;
const thread = (d, c = "#fff3dc", w = 2) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="6 3.4"/>`;
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
/** Squares of two triangles all around. */
const frame = (from) => {
  const at = [];
  for (let i = 0; i < 8; i++) at.push([14 + i * 28.5, 30], [14 + i * 28.5, 404.5]);
  for (let i = 1; i < 13; i++) at.push([14, 30 + i * 28.8], [213.5, 30 + i * 28.8]);
  return at
    .map(([x, y], i) => {
      const [a, b] = [cloths[(i + from) % 6], cloths[(i * 2 + from + 3) % 6]];
      const turn = i % 2;
      return `<path d="${box(x, y, 28.5, 28.8)}" fill="${a}"/><path d="${turn ? `M${x} ${y}h28.5L${x} ${y + 28.8}Z` : `M${x} ${y}h28.5v28.8Z`}" fill="${a === b ? "#f0e2c0" : b}"/><path d="${box(x + 1, y + 1, 26.5, 26.8)}" fill="none" stroke="#3a241c" stroke-opacity=".35"/>`;
    })
    .join("");
};
const sheet = (
  inner,
  i,
) => `<path d="M0 22C80 30 176 30 256 22" fill="none" stroke="#7d6a50" stroke-width="5"/>
<g filter="url(#cloth)"><path d="${box(12, 28, 232, 408)}" fill="#f0e2c0"/>${frame(i)}<path d="${box(42.5, 58.8, 171, 345.7)}" fill="#efe0bd"/>${inner}<path d="${box(12, 28, 232, 408)}" fill="none" stroke="#7d2f26" stroke-width="5"/></g>
<path d="${box(12, 28, 232, 408)}" fill="url(#fold)"/>${[46, 206].map((x) => `<path d="M${x} 10h11l2 34h-15Z" fill="#d3ab72" stroke="#6b4a2a" stroke-width="1.6"/><path d="M${x + 5.5} 22v22" stroke="#6b4a2a" stroke-width="1.6"/>`).join("")}`;
const corn = (x, y) =>
  `${patch(`M${x - 2} ${y}V${y - 52}h5V${y}Z`, "#5f8a45")}${patch(`M${x} ${y - 12}C${x - 20} ${y - 16} ${x - 20} ${y - 36} ${x - 17} ${y - 42}C${x - 12} ${y - 28} ${x - 6} ${y - 22} ${x} ${y - 20}ZM${x + 2} ${y - 18}C${x + 20} ${y - 22} ${x + 20} ${y - 42} ${x + 17} ${y - 48}C${x + 12} ${y - 34} ${x + 8} ${y - 28} ${x + 2} ${y - 26}Z`, "#7ba656")}${patch(`M${x - 5} ${y - 34}C${x - 6} ${y - 56} ${x + 8} ${y - 56} ${x + 7} ${y - 34}Z`, "#efc14a")}`;
// 1. the people of the blue green water
const water = `${patch(box(44, 60, 168, 130), "#f2c98a")}${patch("M128 76a22 22 0 1 0 .1 0Z", "#f0a23c")}
${patch("M44 96L74 92L80 128L96 132L98 176L112 180V300H44Z", "#c05a38")}${patch("M212 88L184 96L180 126L162 132L158 172L144 178V300H212Z", "#b24c30")}
${[128, 158, 196, 232].map((y) => thread(`M48 ${y}H${y > 170 ? 108 : 78}M${y > 170 ? 148 : 182} ${y - 4}H208`, "#f4c79a")).join("")}
${patch("M112 180H144L150 306H106Z", "#4fc0c0")}${[118, 128, 138].map((x) => thread(`M${x} 186V300`, "#eafaf6")).join("")}
${patch("M44 318C70 292 186 292 212 318V352C180 364 76 364 44 352Z", "#36a7ac")}${thread("M62 326H110M130 322H186M84 340H150M164 342H198", "#eafaf6")}
${patch("M44 352C80 364 176 364 212 352V403H44Z", "#a8633c")}${corn(66, 400)}${corn(104, 402)}${corn(150, 402)}${corn(190, 400)}`;
// 2. the declaration
const paper = `${patch(box(44, 60, 168, 262), "#35607f")}${[
  [66, 84],
  [104, 74],
  [150, 78],
  [190, 88],
]
  .map(([x, y]) =>
    patch(`M${x} ${y - 9}l2.6 6h6.4l-5 4.4l2 6.6l-6 -4l-6 4l2 -6.6l-5 -4.4h6.4Z`, "#f4e6c2", "#c9b27e"),
  )
  .join("")}
${patch("M72 110C100 104 150 114 176 106C172 160 180 230 176 300C146 308 104 296 74 304C80 240 70 170 72 110Z", "#f7ecd0", "#a98a56")}
${thread("M92 134C100 124 108 142 116 132S134 128 158 132", "#3a2a24", 3.2)}${[152, 166, 180, 194, 208, 222, 236].map((y, i) => thread(`M88 ${y}H${i === 6 ? 130 : 162}`, "#5a4438", 1.8)).join("")}${[
  [90, 264],
  [126, 262],
  [92, 284],
  [130, 282],
]
  .map(([x, y]) => thread(`M${x} ${y}c6 -12 8 8 14 -4s10 6 16 -2`, "#3a2a24", 2.2))
  .join("")}
${patch("M44 322H212V403H44Z", "#8a5a36")}${thread("M50 346H206M50 376H206", "#c99a68")}
${patch("M76 352H116L122 388H70Z", "#2f3b46")}${patch("M86 338H106V352H86Z", "#46545f")}
${patch("M112 344C140 300 176 256 206 236C206 280 176 324 130 350L112 362Z", "#f3efe2", "#9d9380")}${thread("M114 358C140 320 170 282 200 246", "#8d8370", 2)}${thread("M140 330L152 332M152 312L168 312M166 294L182 292M178 278L192 274", "#8d8370", 1.4)}`;
// 3. a new line in the law, and an open chain
const oval = (x, y, a) =>
  `<g transform="translate(${x},${y}) rotate(${a})">${patch("M-22 -14H22C38 -14 38 14 22 14H-22C-38 14 -38 -14 -22 -14ZM-20 -5C-28 -5 -28 5 -20 5H20C28 5 28 -5 20 -5Z", "#59626b", "#d8dde0")}</g>`;
const law = `${patch(box(44, 60, 168, 176), "#f0bb5a")}${Array.from({ length: 9 }, (_, i) => {
  const a = Math.PI * (1 + (i + 0.5) / 9);
  const p = (r, d) => `${(128 + r * Math.cos(a + d)).toFixed(1)} ${(232 + r * Math.sin(a + d)).toFixed(1)}`;
  return patch(
    `M${p(30, -0.15)}L${p(i % 2 ? 78 : 106, -0.11)}L${p(i % 2 ? 78 : 106, 0.11)}L${p(30, 0.15)}Z`,
    i % 2 ? "#e58a38" : "#f7dd8e",
  );
}).join("")}
${patch(box(44, 232, 168, 171), "#5f7f4c")}${patch("M82 92H176V268H82Z", "#f7ecd0", "#a98a56")}${[112, 126, 140, 154].map((y) => thread(`M94 ${y}H164`, "#5a4438", 1.8)).join("")}${thread("M94 176H164M94 190H150", "#b5452f", 3.4)}${thread("M94 222c6 -12 8 8 14 -4s10 6 16 -2M134 224c6 -12 8 8 14 -4s8 6 14 -2M100 246c6 -12 8 8 14 -4s10 6 16 -2", "#3a2a24", 2.2)}
${oval(74, 326, 20)}${oval(178, 334, -24)}
<g transform="translate(104,352) rotate(-16)">${patch("M14 -14H-22C-38 -14 -38 14 -22 14H8V5H-20C-28 5 -28 -5 -20 -5H14Z", "#59626b", "#d8dde0")}</g><g transform="translate(150,360) rotate(14)">${patch("M-10 -14H22C38 -14 38 14 22 14H-4V5H20C28 5 28 -5 20 -5H-10Z", "#59626b", "#d8dde0")}</g>
${[
  [60, 384],
  [108, 392],
  [150, 394],
  [196, 384],
]
  .map(([x, y]) =>
    patch(
      `M${x} ${y - 12}c4 -6 10 0 5 5c8 0 8 9 0 8c3 7 -6 9 -6 2c-4 6 -11 1 -6 -4c-8 -1 -6 -10 1 -7c-3 -6 2 -9 6 -4Z`,
      "#f6e4b2",
      "#d08a2c",
    ),
  )
  .join("")}`;
export const sheets = [water, paper, law].map(sheet);
