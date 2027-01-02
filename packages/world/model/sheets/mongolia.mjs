// Three hangings of felt and silk: every piece is sewn on, with a cord around it. Each sheet is 256 x 448.
export const W = 256;
export const H = 448;
const gold = "#f0c04a";
export const defs = `
<linearGradient id="silk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b6ba8"/><stop offset=".45" stop-color="#1f5590"/><stop offset=".6" stop-color="#3a7cba"/><stop offset="1" stop-color="#17406f"/></linearGradient>
<filter id="felt" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="6" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="g"/><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="2" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 .1 0 0 0 0 .07 0 0 0 0 .05 1 0 0 0 -.42" result="d"/><feComposite in="d" in2="g" operator="in" result="e"/><feMerge><feMergeNode in="g"/><feMergeNode in="e"/></feMerge></filter>
<filter id="up" x="-10%" y="-10%" width="124%" height="124%"><feDropShadow dx="1.3" dy="2.2" stdDeviation="1.4" flood-color="#1c0f0c" flood-opacity=".55"/></filter>`;
/** A piece of felt, with a twisted cord around it. */
const piece = (d, c, cord = "#fff4dc", w = 2.2) =>
  `<g filter="url(#up)"><path d="${d}" fill="${c}"/><path d="${d}" fill="none" stroke="${cord}" stroke-width="${w}"/><path d="${d}" fill="none" stroke="#3a1f18" stroke-opacity=".45" stroke-width="${w}" stroke-dasharray="2 3"/></g>`;
const cord = (d, c = gold, w = 2.6) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/><path d="${d}" fill="none" stroke="#3a1f18" stroke-opacity=".4" stroke-width="${w}" stroke-dasharray="2 3"/>`;
/** The pattern that runs back and forth along a border. */
const key = (y, s) => {
  let d = `M34 ${y}`;
  for (let x = 34; x < 216; x += 26.4)
    d += `v${-9 * s}h20v${13 * s}h-10v${-6 * s}M${(x + 26.4).toFixed(1)} ${y}h-3`;
  return cord(d, gold, 2.2);
};
const sheet = (
  inner,
) => `<path d="M4 14H252" stroke="#5a3519" stroke-width="9" stroke-linecap="round"/><path d="M6 12H250" stroke="#a8713e" stroke-width="3" stroke-linecap="round"/><path d="M128 4l9 10l-9 10l-9 -10Z" fill="${gold}" stroke="#5a3519"/>
<g filter="url(#felt)"><path d="M14 18H242V424H14Z" fill="url(#silk)"/><path d="M14 18H242V424H14Z" fill="none" stroke="#b5322b" stroke-width="7"/><path d="M36 62H220V380H36Z" fill="#f2e2bd"/>${key(47, 1)}${key(405, 1)}<path d="M36 62H220V380H36Z" fill="none" stroke="#b5322b" stroke-width="6"/><path d="M36 62H220V380H36Z" fill="none" stroke="${gold}" stroke-width="2"/>${inner}</g>${Array.from({ length: 19 }, (_, i) => `<path d="M${20 + i * 12} 426v${16 + (i % 3) * 2}" stroke="${i % 2 ? gold : "#b5322b"}" stroke-width="4" stroke-linecap="round"/>`).join("")}`;
/** A round felt tent. */
const ger = (x, y, s, c = "#fbf7ec") =>
  `<g transform="translate(${x},${y}) scale(${s})">${piece("M-34 0V-24C-34 -30 34 -30 34 -24V0Z", c, "#b5322b")}${piece("M-38 -24C-26 -42 -12 -48 0 -48S26 -42 38 -24C20 -18 -20 -18 -38 -24Z", "#efe6d2", "#b5322b")}${piece("M-8 0V-22H8V0Z", "#e0702f")}${piece("M-8 -48C-6 -54 6 -54 8 -48Z", "#3a6ea5")}${cord("M-34 -12H-9M9 -12H34", "#3a6ea5", 2.4)}</g>`;
const horse = (x, y, s, c, coat) =>
  `<g transform="translate(${x},${y}) scale(${s},${Math.abs(s)})">${piece("M-30 -10C-36 -26 -14 -30 2 -28C14 -30 18 -44 26 -52L30 -58L34 -52C44 -46 46 -40 50 -34L44 -28C40 -32 36 -32 34 -30C34 -18 30 -10 26 -6L30 20H22L16 -2C6 2 -8 2 -16 -2L-22 20H-30L-28 -2C-30 -4 -30 -6 -30 -10Z", c, "#3a1f18", 1.8)}${piece("M26 -52C18 -46 12 -38 10 -28L18 -26C18 -36 24 -44 30 -50ZM-30 -16C-44 -14 -46 2 -44 14L-38 12C-38 2 -34 -4 -28 -6Z", "#3a1f18", "#3a1f18", 1)}${coat ? `${piece("M-10 -26C-12 -46 -6 -58 2 -58S14 -46 12 -28L10 -6H0L-2 -24Z", coat)}${cord("M-10 -36H12", gold, 3)}${piece("M-4 -66a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z", "#c98a5c", "#3a1f18", 1.4)}${piece("M-8 -68C-6 -80 12 -80 14 -68ZM3 -78l3 -8l3 8Z", "#b5322b")}` : ""}</g>`;
const clouds = (y) =>
  [
    [66, y],
    [150, y + 14],
    [190, y - 8],
  ]
    .map(([x, q]) =>
      piece(
        `M${x - 20} ${q}C${x - 24} ${q - 12} ${x - 10} ${q - 14} ${x - 8} ${q - 8}C${x - 6} ${q - 20} ${x + 10} ${q - 20} ${x + 10} ${q - 8}C${x + 20} ${q - 14} ${x + 28} ${q - 4} ${x + 20} ${q}Z`,
        "#fbf7ec",
        "#3a6ea5",
        1.8,
      ),
    )
    .join("");
// 1. everybody who lives in tents of felt
const one = `${piece("M40 66H216V210H40Z", "#7fb4cf", "#7fb4cf")}${clouds(100)}${piece("M40 176C70 150 100 158 128 172C160 150 196 156 216 172V376H40Z", "#7ea24c")}${piece("M40 226C90 210 160 212 216 228V376H40Z", "#96b65a")}
${ger(128, 236, 1.05)}${ger(70, 222, 0.58)}${ger(186, 222, 0.58)}
${horse(74, 290, 0.66, "#a8653a", "#3a6ea5")}${horse(182, 292, -0.66, "#e9dcc0", "#b5322b")}${horse(72, 356, 0.74, "#5d3b2c", "#e0a341")}${horse(184, 356, -0.74, "#c98a4a", "#4b8a5a")}
${piece("M128 284C138 296 138 306 134 314C140 310 142 306 142 302C148 316 142 328 128 328S108 316 114 302C114 306 116 310 122 314C118 306 118 296 128 284Z", "#e0702f", gold)}`;
// 2. a palace in the snow
const roof = (x, y, w, c) =>
  piece(
    `M${x - w} ${y}C${x - w * 0.7} ${y - 6} ${x - w * 0.5} ${y - 20} ${x - w * 0.42} ${y - 26}H${x + w * 0.42}C${x + w * 0.5} ${y - 20} ${x + w * 0.7} ${y - 6} ${x + w} ${y}L${x + w + 4} ${y - 8}L${x + w * 0.86} ${y + 8}H${x - w * 0.86}L${x - w - 4} ${y - 8}Z`,
    c,
    gold,
  );
const two = `${piece("M40 66H216V250H40Z", "#9cc3d8", "#9cc3d8")}${piece("M186 88a15 15 0 1 0 .1 0Z", gold, "#b5322b")}${piece("M40 214C76 188 120 196 150 206C176 190 200 196 216 206V260H40Z", "#c9dbe4")}
${piece("M92 150H164V178H92Z", "#b5322b")}${roof(128, 150, 50, "#3f7d55")}${piece("M76 200H180V262H76Z", "#b5322b")}${roof(128, 200, 70, "#3f7d55")}${[86, 108, 142, 164].map((x) => piece(`M${x} 210h8v52h-8Z`, "#e0702f", gold, 1.4)).join("")}${piece("M118 262V220H138V262Z", "#5d2a1f", gold)}${[100, 120, 140].map((x) => cord(`M${x} 158h12v12h-12Z`, gold, 1.8)).join("")}${piece("M62 262H194V274H62Z", "#d9d2c0")}
${piece("M40 274C90 262 170 264 216 276V376H40Z", "#fbf9f2", "#9cc3d8")}${cord("M60 300C80 294 96 300 110 296M150 302C170 296 190 302 204 298M56 340C70 336 84 340 92 338", "#9cc3d8", 2)}
${cord("M84 366V246", "#8a5a30", 5)}${piece("M86 250C104 240 118 258 142 246V290C118 302 104 284 86 294Z", "#f0b52e", "#b5322b")}
${ger(178, 352, 0.72)}${[
  [56, 92],
  [92, 116],
  [140, 90],
  [204, 140],
  [58, 158],
  [200, 320],
  [120, 328],
  [60, 318],
  [148, 358],
]
  .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#fff" stroke="#8fb3c8" stroke-width="1"/>`)
  .join("")}`;
// 3. everybody chooses
const three = `${piece("M40 66H216V210H40Z", "#7fb4cf", "#7fb4cf")}${clouds(98)}${piece("M40 176L72 146L104 168L140 136L176 170L196 152L216 168V230H40Z", "#6f8fb5")}
${[
  [60, 226, "#b5322b"],
  [92, 220, "#3a6ea5"],
  [126, 224, "#e0a341"],
  [160, 220, "#4b8a5a"],
  [194, 226, "#8a4a78"],
]
  .map(
    ([x, y, c], i) =>
      `${piece(`M${x - 17} ${y + 50}V${y + 14}C${x - 15} ${y} ${x + 15} ${y} ${x + 17} ${y + 14}V${y + 50}Z`, c)}${cord(`M${x - 17} ${y + 32}H${x + 17}`, gold, 3.4)}${piece(`M${x - 9} ${y - 6}a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z`, "#d09a6a", "#3a1f18", 1.4)}${piece(`M${x - 12} ${y - 7}C${x - 13} ${y - 22} ${x + 13} ${y - 22} ${x + 12} ${y - 7}C${x + 4} ${y - 11} ${x - 4} ${y - 11} ${x - 12} ${y - 7}Z`, ["#5d3b2c", "#a8653a", "#3a2a2a", "#c9b08a", "#5d3b2c"][i], "#3a1f18", 1.4)}`, i % 2 ? "#5d3b2c" : "#3a6ea5")}`,
  )
  .join("")}
${piece("M40 272C90 264 166 264 216 272V376H40Z", "#d8b070")}${piece("M78 312H178V370H78Z", "#8a4f2c")}${piece("M72 300H184V316H72Z", "#b5322b", gold)}${piece("M106 304H150V311H106Z", "#2a1713", gold, 1.6)}${cord("M92 332H164V356H92ZM104 344H152M128 334V354", gold, 2.2)}
${piece("M112 270L144 264L150 306L118 308Z", "#fbf7ec", "#3a6ea5")}${cord("M122 284l7 8l12 -16", "#b5322b", 4)}${piece("M140 268C152 258 166 250 184 246L196 262C180 268 166 276 156 288C150 288 142 282 140 276Z", "#d09a6a", "#3a1f18", 1.6)}${piece("M180 240L214 228V262L194 270Z", "#3a6ea5", gold)}`;
export const sheets = [one, two, three].map(sheet);
