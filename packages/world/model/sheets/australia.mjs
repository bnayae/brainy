// Three waggas on a line: blankets of flour sacks and old clothes, with a picture sewn on. Each sheet is 256 x 448.
export const W = 256;
export const H = 448;
const wool = ["#4f5a5f", "#7c6a58", "#8d4a3a", "#5f6d4e", "#a08a68", "#3f4c63", "#6e5560", "#b3a283"];
export const defs = `
<pattern id="check" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M0 3.5H14M3.5 0V14" stroke="#fff" stroke-opacity=".22" stroke-width="2"/><path d="M0 10.5H14M10.5 0V14" stroke="#000" stroke-opacity=".22" stroke-width="2.4"/></pattern>
<pattern id="line" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M3 0V7" stroke="#fff" stroke-opacity=".3" stroke-width="1.2"/></pattern>
<filter id="wool" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="12" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="g"/><feTurbulence type="turbulence" baseFrequency=".42 .5" numOctaves="2" seed="5" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 .12 0 0 0 0 .09 0 0 0 0 .06 .8 0 0 0 -.1" result="d"/><feComposite in="d" in2="g" operator="in" result="e"/><feMerge><feMergeNode in="g"/><feMergeNode in="e"/></feMerge></filter>
<filter id="on" x="-10%" y="-10%" width="122%" height="122%"><feDropShadow dx="1.1" dy="2" stdDeviation="1.2" flood-color="#17110d" flood-opacity=".5"/></filter>
<linearGradient id="hang" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".2" stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="#000" stop-opacity=".1"/><stop offset=".75" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>`;
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const patch = (d, c, thread = "#f3e7cb", over = "") =>
  `<g filter="url(#on)"><path d="${d}" fill="${c}"/>${over ? `<path d="${d}" fill="url(#${over})"/>` : ""}<path d="${d}" fill="none" stroke="${thread}" stroke-width="1.6" stroke-dasharray="6 4"/></g>`;
const thread = (d, c = "#f3e7cb", w = 2) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="6 3.4"/>`;
/** Pieces of every size, as they came. */
const ground = (from) => {
  const rows = [
    [30, 74, 128],
    [102, 34, 222],
    [176, 30, 226],
    [252, 32, 220],
    [326, 34, 224],
    [402, 84, 156],
  ];
  const high = [72, 74, 76, 74, 76, 32];
  return rows
    .flatMap(([y, a, b], r) => [
      [12, y, a - 12, high[r]],
      [a, y, b - a, high[r]],
      [b, y, 244 - b, high[r]],
    ])
    .map(([x, y, w, h], i) => {
      const c = wool[(i * 3 + from * 2) % 8];
      const over = ["", "check", "line"][(i + from) % 3];
      return `<path d="${box(x, y, w, h)}" fill="${c}"/>${over ? `<path d="${box(x, y, w, h)}" fill="url(#${over})"/>` : ""}<path d="${box(x, y, w, h)}" fill="none" stroke="#1d1511" stroke-opacity=".6" stroke-width="1.6"/>${thread(box(x + 3.5, y + 3.5, w - 7, h - 7), "#e8d9b8", 1.1)}`;
    })
    .join("");
};
const sheet = (
  inner,
  i,
) => `<path d="M0 20C80 28 176 28 256 20" fill="none" stroke="#8b8f90" stroke-width="3"/>
<g filter="url(#wool)">${ground(i)}${patch(box(36, 64, 184, 326), "#e5d5b0")}${inner}<path d="${box(12, 30, 232, 404)}" fill="none" stroke="#3b2c22" stroke-width="5"/></g>
<path d="${box(12, 30, 232, 404)}" fill="url(#hang)"/>${[48, 198].map((x) => `<path d="M${x} 10h10l2 30h-14Z" fill="#d8b47e" stroke="#5a3b20" stroke-width="1.5"/><path d="M${x + 5} 20v20" stroke="#5a3b20" stroke-width="1.5"/>`).join("")}`;
const tree = (x, y, s) =>
  `<g transform="translate(${x},${y}) scale(${s})">${patch("M-5 0C-3 -24 -10 -40 -20 -56L-14 -60C-6 -50 -2 -44 0 -36C4 -50 10 -58 20 -68L25 -63C14 -50 8 -36 7 -24L8 0Z", "#efe6d6", "#8d7a66")}${patch("M-40 -58C-44 -78 -22 -88 -14 -76C-8 -84 8 -78 2 -64C-4 -52 -34 -46 -40 -58ZM6 -72C2 -92 26 -102 34 -88C48 -90 50 -68 36 -64C26 -58 8 -60 6 -72Z", "#6f8f55")}</g>`;
// 1. around a fire, by the water, long ago
const sitting = (x, y, s, c) =>
  `<g transform="translate(${x},${y}) scale(${s},1)">${patch("M-14 0C-18 -16 -14 -32 -4 -34C6 -34 8 -22 8 -14L22 -10L24 0Z", c)}${patch("M-10 -42a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z", "#5d3826", "#2a1712")}${patch("M-12 -42C-14 -56 10 -58 10 -44C4 -50 -4 -50 -12 -42Z", "#2a1b18", "#5d4a40")}</g>`;
const first = `${patch(box(40, 68, 176, 150), "#2c3e66")}${[
  [60, 88, 3],
  [84, 112, 2.2],
  [108, 84, 2.4],
  [134, 104, 3.2],
  [160, 82, 2.2],
  [186, 100, 2.8],
  [202, 128, 2],
  [70, 140, 2],
  [148, 136, 2.2],
  [112, 128, 1.8],
]
  .map(
    ([x, y, r]) =>
      `<path d="M${x} ${y - r * 2.4}L${x + r * 0.7} ${y - r * 0.7}L${x + r * 2.4} ${y}L${x + r * 0.7} ${y + r * 0.7}L${x} ${y + r * 2.4}L${x - r * 0.7} ${y + r * 0.7}L${x - r * 2.4} ${y}L${x - r * 0.7} ${y - r * 0.7}Z" fill="#f8e9b8"/>`,
  )
  .join("")}
${patch("M40 218C60 176 92 170 116 186C150 164 196 172 216 204V240H40Z", "#9c4a30")}${patch(box(40, 236, 176, 60), "#3f7f92")}${thread("M52 252H110M130 248H196M64 270H150M164 272H206", "#d8ecec")}
${patch("M40 290C80 280 176 280 216 290V386H40Z", "#b8623a")}${tree(194, 306, 0.9)}
${sitting(72, 352, 1, "#a8815a")}${sitting(178, 354, -1, "#8a5a3c")}${sitting(98, 380, 1, "#c29a68")}
${patch("M128 318C140 332 142 342 136 352C144 350 146 344 146 340C152 356 144 366 128 366S104 356 110 340C110 346 114 350 120 352C114 342 118 330 128 318Z", "#ec8a35", "#f8dd8e")}${thread("M108 372L148 364M110 364L148 373", "#4a2c1e", 5)}`;
// 2. eleven ships in a green bay
const ship = (x, y, s) =>
  `<g transform="translate(${x},${y}) scale(${s})">${patch("M-34 0H36L28 18H-24Z", "#6b4128")}${thread("M-14 0V-52M14 0V-58", "#4a2c1e", 3.4)}${patch("M-28 -44H-2L2 -26H-30ZM-30 -24H2L4 -6H-32Z", "#f6efdd", "#9d8d70")}${patch("M4 -50H28L32 -30H2ZM2 -28H33L36 -8H4Z", "#f6efdd", "#9d8d70")}</g>`;
const ships = `${patch(box(40, 68, 176, 92), "#a9cbd2")}${patch("M40 168C56 128 84 124 104 142C120 126 140 132 150 146C170 122 200 126 216 150V176H40Z", "#62814e")}
${patch(box(40, 164, 176, 142), "#3f7f92")}${ship(74, 190, 0.5)}${ship(124, 184, 0.46)}${ship(172, 190, 0.5)}${ship(102, 240, 0.86)}${ship(176, 250, 0.82)}${thread("M50 214H74M140 212H166M52 270H74M130 274H150M60 290H190", "#d8ecec")}
${patch("M40 306C90 292 166 296 216 310V386H40Z", "#d9b679")}${tree(62, 352, 0.82)}
${[
  [112, 364, "#a8815a", 1],
  [140, 360, "#8a5a3c", 1.1],
  [168, 366, "#c29a68", 0.9],
  [188, 372, "#a8815a", 0.66],
]
  .map(
    ([x, y, c, s]) =>
      `<g transform="translate(${x},${y}) scale(${s})">${patch("M-9 14V-16C-9 -26 9 -26 9 -16V14Z", c)}${patch("M-8 -31a8 8 0 1 0 16 0a8 8 0 1 0 -16 0Z", "#2a1b18", "#5d4a40")}</g>`,
  )
  .join("")}`;
// 3. six pieces, one country
const parts = [
  ["M52 176C56 158 78 152 92 142L98 134V216C84 222 70 226 60 222C60 208 50 194 52 176Z", "#c9803c"],
  // The north belonged to South Australia then.
  [
    "M100 134C106 126 114 124 120 128L136 124L134 138L138 142V178H146V232C136 232 130 220 122 212C114 208 106 210 100 214Z",
    "#b3a05a",
  ],
  ["M140 142C146 150 152 148 154 136L160 118L168 140L182 158L198 184L200 194H148V178H140Z", "#a0503a"],
  ["M148 196H200C200 210 194 220 190 226L176 218L148 212Z", "#4f7486"],
  ["M148 214L174 220L188 228L176 238C168 242 156 240 148 234Z", "#5f8050"],
  ["M164 250H184C184 262 176 270 172 268C166 264 164 258 164 250Z", "#8a5a78"],
];
const union = `${patch(box(40, 68, 176, 214), "#a9cbd2")}${parts.map(([d, c]) => patch(d, c)).join("")}
${patch(box(40, 282, 176, 104), "#5f6d4e")}${[0, 1, 2, 3, 4, 5]
  .map((i) => {
    const x = 58 + i * 28;
    return `${patch(`M${x - 11} 372V336C${x - 11} 324 ${x + 11} 324 ${x + 11} 336V372Z`, ["#c9803c", "#8d4a3a", "#b3a05a", "#4f7486", "#8a5a78", "#e5d5b0"][i])}${patch(`M${x - 8} 314a8 8 0 1 0 16 0a8 8 0 1 0 -16 0Z`, "#e0b08c", "#7a4a34")}${patch(`M${x - 9} 312C${x - 9} 300 ${x + 9} 300 ${x + 9} 312Z`, "#4a3226")}`;
  })
  .join("")}${thread("M69 346H75M97 346H103M125 346H131M153 346H159M181 346H187", "#e0b08c", 5)}`;
export const sheets = [first, ships, union].map(sheet);
