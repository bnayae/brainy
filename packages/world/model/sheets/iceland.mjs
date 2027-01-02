// Three pages of calfskin, as in the old books of Iceland. Each sheet is 256 x 448.
export const W = 256,
  H = 448;
const ink = "#2b1a12",
  red = "#a8321f",
  blue = "#2f5d7c",
  green = "#4f7a52",
  gold = "#d6a03a",
  white = "#f8efdc",
  wood = "#8a5a34",
  _ice = "#cfe3e6";
const defs = `
<filter id="skin" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".012 .016" numOctaves="4" seed="8" result="a"/><feColorMatrix in="a" type="matrix" values="0 0 0 0 .42 0 0 0 0 .24 0 0 0 0 .10 2.2 0 0 0 -.92" result="b"/><feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="2" seed="3" result="c"/><feColorMatrix in="c" type="matrix" values="0 0 0 0 .3 0 0 0 0 .18 0 0 0 0 .08 .9 0 0 0 -.44" result="d"/><feComposite in="b" in2="SourceAlpha" operator="in" result="e"/><feComposite in="d" in2="SourceAlpha" operator="in" result="f"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="e"/><feMergeNode in="f"/></feMerge></filter>
<filter id="hand" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="21" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G" result="g"/><feTurbulence type="fractalNoise" baseFrequency=".3" numOctaves="3" seed="5" result="w"/><feColorMatrix in="w" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.3 0 0 0 1.68" result="m"/><feComposite in="g" in2="m" operator="in"/></filter>
<linearGradient id="page" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0dcb4"/><stop offset=".6" stop-color="#e2c592"/><stop offset="1" stop-color="#c79a62"/></linearGradient>
<linearGradient id="aurora" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#20405e"/><stop offset=".6" stop-color="#3f7c86"/><stop offset="1" stop-color="#9cc7b0"/></linearGradient>
<clipPath id="in"><rect x="36" y="92" width="184" height="290"/></clipPath>`;
const S = (d, f, w = 3.6) => `<path d="${d}" fill="${f}" stroke="${ink}" stroke-width="${w}"/>`;
const L = (d, w = 2.8, c = ink) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
/** A ribbon that is woven with itself, from side to side. */
const braid = (y, c1, c2) => {
  let s = "";
  for (let x = 36; x < 220; x += 23) {
    s += `<path d="M${x} ${y}c8 0 15 16 23 16" stroke="${ink}" stroke-width="10" fill="none"/><path d="M${x} ${y}c8 0 15 16 23 16" stroke="${c1}" stroke-width="5.4" fill="none"/><path d="M${x} ${y + 16}c8 0 15 -16 23 -16" stroke="${ink}" stroke-width="10" fill="none"/><path d="M${x} ${y + 16}c8 0 15 -16 23 -16" stroke="${c2}" stroke-width="5.4" fill="none"/>`;
  }
  return s;
};
const script = (y, n) =>
  Array.from({ length: n }, (_, k) => {
    let d = "";
    let x = 38;
    let i = 0;
    while (x < 216) {
      const w = 5 + ((i * 7 + k * 5) % 4);
      if ((i * 5 + k * 3) % 7 !== 0)
        d += `M${x} ${y + k * 11}l${w * 0.3} -4.5l${w * 0.35} 4.5l${w * 0.3} -4.5`;
      x += w + 1.4;
      i++;
    }
    return L(d, 1.6, k === 0 ? red : "#4a3020");
  }).join("");
const sheet = (
  a,
  b,
  inner,
) => `<path d="M14 16C60 8 110 20 168 11C206 7 232 13 243 20C251 90 239 170 246 250C251 330 244 390 240 434C190 443 132 430 84 438C50 442 26 438 13 430C6 350 18 268 10 190C5 120 8 60 14 16Z" fill="url(#page)" stroke="#6b4324" stroke-width="2.4" filter="url(#skin)"/>
<path d="M28 30a7 9 0 1 0 .1 0ZM222 404a8 6 0 1 0 .1 0Z" fill="#8a5a34" opacity=".35"/>
<g filter="url(#hand)" stroke-linejoin="round" stroke-linecap="round">${script(40, 3)}${braid(70, a, b)}<g clip-path="url(#in)">${inner}</g><path d="M36 92H220V382H36Z" fill="none" stroke="${ink}" stroke-width="4"/>${script(400, 2)}</g>`;
const waves = (y0, c, n = 9) =>
  Array.from({ length: n }, (_, k) => {
    let d = `M30 ${y0 + k * 13}`;
    for (let x = 30; x < 226; x += 22) d += `q5.5 -9 11 0t11 0`;
    return L(d, 2.6, c);
  }).join("");
// 1. a ship finds the island
const ship = `<path d="M30 88H226V260H30Z" fill="url(#aurora)"/>
${L("M48 120C70 100 84 136 108 112S150 128 172 104S206 118 218 102", 7, "#9ee0bd")}${L("M60 142C86 122 104 154 130 132S180 146 210 126", 4, "#c9f0d2")}
${S("M30 252C50 236 60 210 78 196L92 206L112 176L136 200L150 190C168 208 186 236 226 250V270H30Z", "#5d6f77")}${S("M112 176L136 200L128 210L118 202L108 214L100 204L92 206Z", white, 2.4)}${S("M78 196L92 206L84 214L72 210Z", white, 2.4)}
<path d="M30 256H226V390H30Z" fill="${blue}"/>${waves(272, "#8fbccb")}
<g transform="translate(128,0)">${L("M0 320V182", 5, ink)}${L("M0 320V182", 2, wood)}
${S("M-46 200C-20 192 20 192 46 200C52 226 52 252 44 274C20 264 -20 264 -44 274C-52 252 -52 226 -46 200Z", white)}
${[-34, -11, 12].map((x, i) => `<path d="M${x} ${[197, 194, 194][i]}C${x - 2} 220 ${x - 2} 246 ${x} ${[270, 267, 267][i]}L${x + 12} ${[268, 266, 268][i]}C${x + 12} 246 ${x + 12} 220 ${x + 12} ${[195, 194, 196][i]}Z" fill="${red}"/>`).join("")}${L("M-46 200C-20 192 20 192 46 200C52 226 52 252 44 274C20 264 -20 264 -44 274C-52 252 -52 226 -46 200Z")}${L("M-54 199H54", 5)}
${L("M-44 274L-66 318M44 274L66 318", 1.8)}
${S("M-88 262C-76 256 -66 262 -68 272C-72 268 -78 268 -78 274C-76 296 -66 312 -48 320H48C66 312 76 296 78 272C78 262 86 256 92 262C88 264 88 268 88 274C88 312 66 344 40 350H-40C-66 344 -88 312 -88 274C-94 274 -94 266 -88 262Z", wood)}
${S("M-88 262C-98 262 -100 272 -92 274C-86 276 -80 272 -78 268", gold, 2.6)}<circle cx="-86" cy="267" r="1.8" fill="${ink}"/>
${L("M-74 306C-50 330 50 330 76 306M-62 328C-40 342 40 342 62 328", 2)}
${[-44, -22, 0, 22, 44].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 316 : 314}" r="11" fill="${[gold, red, green, gold, red][i]}" stroke="${ink}" stroke-width="3"/><circle cx="${x}" cy="${i % 2 ? 316 : 314}" r="3.4" fill="${white}" stroke="${ink}" stroke-width="2"/>`).join("")}</g>
${L("M40 352q8 -10 16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0", 3, white)}${L("M196 150q7 -8 12 0q6 -8 12 0M182 164q5 -6 9 0q5 -6 9 0", 2.6, white)}`;
// 2. everybody comes to one place and decides together
const one = (x, y, c, k = 1, h = "#7a4a2a") =>
  `<g transform="translate(${x},${y}) scale(${k})">${S("M-13 34C-14 14 -11 2 0 2C11 2 14 14 13 34Z", c, 3)}${S("M0 -16a9.5 9.5 0 1 0 .1 0Z", "#e0ab80", 2.8)}${S("M-10 -7C-10 -19 10 -19 10 -7C5 -11 -5 -11 -10 -7Z", h, 2.2)}</g>`;
const thing = `<path d="M30 88H226V390H30Z" fill="#b9d6d8"/><path d="M178 112a17 17 0 1 0 .1 0Z" fill="${gold}" stroke="${ink}" stroke-width="3"/>
${S("M26 214L50 176L66 190L92 150L112 178L134 160L160 196L186 172L230 216V260H26Z", "#7d93a0")}${S("M92 150L112 178L102 184L92 176L80 184L76 174Z", white, 2.4)}
${S("M26 232C70 216 90 214 128 214C168 214 196 220 230 234V392H26Z", green)}
${S("M128 268V232L140 210L152 224L170 196L186 214L200 204L214 232L228 240V296H128Z", "#5b6068")}${L("M152 224L150 262M170 196L172 236M186 214L190 262M206 234L204 270M140 232V260", 2.2, "#33373e")}
${one(168, 178, red, 1.15, "#c98b3a")}${L("M180 190L198 168", 5, "#e0ab80")}${L("M180 190L198 168", 1)}
${L("M84 232V276", 3)}${S("M84 232L112 238L84 250Z", gold, 2.6)}
${[
  [52, 268, blue],
  [80, 262, gold],
  [108, 268, red],
  [66, 294, white],
  [96, 292, green],
  [126, 296, blue],
  [156, 298, gold],
  [186, 296, white],
  [48, 322, red],
  [80, 324, blue],
  [112, 324, gold],
  [144, 328, red],
  [176, 326, blue],
  [206, 322, gold],
  [62, 354, white],
  [96, 356, red],
  [130, 358, blue],
  [164, 358, green],
  [198, 354, red],
]
  .map(([x, y, c], i) => one(x, y, c, 1, ["#7a4a2a", "#c98b3a", "#3c2618", "#b9aa93"][i % 4]))
  .join("")}`;
// 3. two ships and a net
const fish = (x, y, k, r, c) =>
  `<g transform="translate(${x},${y}) rotate(${r}) scale(${k})">${S("M-20 0C-10 -12 10 -11 18 0C10 11 -10 12 -20 0ZM17 0L30 -9L27 0L30 9Z", c, 2.6)}<circle cx="-12" cy="-2" r="1.9" fill="${ink}"/>${L("M-5 -7C-2 -3 -2 3 -5 7M4 -6v4M9 2v3", 1.8)}</g>`;
const boat = (x, y, f, hull, flag) =>
  `<g transform="translate(${x},${y}) scale(${f},1)">${S("M-42 0H-34V-4H26L46 -14C44 6 38 18 30 22H-34C-40 16 -42 8 -42 0Z", hull)}${L("M-38 8H40", 2.4, white)}${S("M-14 -4V-26H12V-4Z", white, 3)}${S("M-8 -20H6V-13H-8Z", blue, 2)}${S("M-28 -4V-24H-19V-4Z", hull, 2.8)}${L("M4 -26V-58M-34 -4V-30", 2.8)}<g transform="translate(4,-58) scale(${f},1)">${flag}</g>${L("M4 -54L42 -14", 1.5)}</g>`;
const ist = (s) =>
  `<g transform="translate(${s < 0 ? -27 : 0},0)">${S("M0 0H27V18H0Z", "#25508c", 2.4)}<path d="M9 1V17M1 9H26" stroke="${white}" stroke-width="6"/><path d="M9 1V17M1 9H26" stroke="${red}" stroke-width="2.8"/></g>`;
const plain = `<g transform="translate(-27,0)">${S("M0 0H27V18H0Z", "#25508c", 2.4)}<path d="M1 1L26 17M26 1L1 17" stroke="${white}" stroke-width="3.4"/><path d="M13.5 1V17M1 9H26" stroke="${white}" stroke-width="6"/><path d="M13.5 1V17M1 9H26" stroke="${red}" stroke-width="3"/></g>`;
const cod = `<path d="M30 88H226V200H30Z" fill="#c4dcdc"/>${S("M26 190L58 158L76 172L102 140L126 166L146 154L182 190Z", "#7d93a0", 3)}${S("M102 140L126 166L114 168L102 160L90 168L86 160Z", white, 2.4)}
<path d="M30 186H226V390H30Z" fill="${blue}"/>${waves(204, "#7fb0c2", 3)}
${boat(84, 190, 1, "#6b7580", ist(1))}${boat(178, 202, -1, red, plain)}
${L("M214 212C222 240 214 262 196 280", 3.4)}${L("M214 212C222 240 214 262 196 280", 1.4, gold)}
${L("M96 212C104 240 128 262 150 262", 3.4)}${S("M146 254L168 262L150 274L158 263Z", "#b9c3c7", 3)}
${S("M182 270C150 262 110 282 92 320C84 342 96 362 118 364C156 366 190 330 200 290Z", "none", 3.6)}
<clipPath id="net"><path d="M182 270C150 262 110 282 92 320C84 342 96 362 118 364C156 366 190 330 200 290Z"/></clipPath><g clip-path="url(#net)">${Array.from({ length: 16 }, (_, i) => L(`M${60 + i * 13} 250L${160 + i * 13} 380M${240 - i * 13} 250L${140 - i * 13} 380`, 1.5, "#e8d6a6")).join("")}</g>
${fish(128, 336, 1, -28, gold)}${fish(160, 304, 0.9, -44, gold)}${fish(60, 262, 1.05, 8, "#a9bfae")}${fish(62, 306, 0.9, -16, "#a9bfae")}${fish(198, 350, 1.1, 186, "#a9bfae")}${fish(58, 354, 0.95, 14, "#a9bfae")}${fish(200, 318, 0.8, 160, gold)}`;
export const sheets = [sheet(red, gold, ship), sheet(green, gold, thing), sheet(blue, white, cod)];
export { defs };
