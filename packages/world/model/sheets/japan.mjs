// Three hanging scrolls of Japan, printed like from wood. Each sheet is 256 x 448.
export const W = 256,
  H = 448;
const ink = "#1d1a26",
  red = "#b8332c",
  indigo = "#22416b",
  _sky = "#9fc0cf",
  gold = "#d9a441",
  paper = "#f5ead0",
  white = "#fbf6e8";
const defs = `
<filter id="washi"><feTurbulence type="fractalNoise" baseFrequency="0.02 0.28" numOctaves="3" seed="2" result="a"/><feColorMatrix in="a" type="matrix" values="0 0 0 0 .32 0 0 0 0 .22 0 0 0 0 .10 .9 0 0 0 -.34" result="d"/><feComposite in="d" in2="SourceAlpha" operator="in" result="e"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="e"/></feMerge></filter>
<filter id="wood" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="11" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="g"/><feTurbulence type="fractalNoise" baseFrequency=".012 .22" numOctaves="3" seed="6" result="w"/><feColorMatrix in="w" type="matrix" values="0 0 0 0 1 0 0 0 0 .95 0 0 0 0 .82 .95 0 0 0 -.44" result="m"/><feComposite in="m" in2="g" operator="in" result="q"/><feMerge><feMergeNode in="g"/><feMergeNode in="q"/></feMerge></filter>
<linearGradient id="day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f5d86"/><stop offset=".22" stop-color="#a9c9d2"/><stop offset=".62" stop-color="#f3e6c4"/><stop offset="1" stop-color="#efcf9c"/></linearGradient>
<linearGradient id="dawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34608a"/><stop offset=".3" stop-color="#e9dcc0"/><stop offset=".62" stop-color="#f0b48a"/><stop offset="1" stop-color="#d9735a"/></linearGradient>
<linearGradient id="gray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8332c"/><stop offset=".3" stop-color="#e8b07e"/><stop offset=".75" stop-color="#f5e8ca"/></linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7db0ba"/><stop offset="1" stop-color="#1d4a75"/></linearGradient>
<linearGradient id="rod" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d4a2c"/><stop offset=".35" stop-color="#c98a55"/><stop offset="1" stop-color="#4a2716"/></linearGradient>
<pattern id="weave" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="${indigo}"/><g fill="none" stroke="#c9a75a" stroke-width="1.5"><circle cx="11" cy="11" r="11"/><circle cx="0" cy="0" r="11"/><circle cx="22" cy="0" r="11"/><circle cx="0" cy="22" r="11"/><circle cx="22" cy="22" r="11"/></g></pattern>
<clipPath id="pic"><rect x="32" y="66" width="192" height="312"/></clipPath>`;
const S = (d, f, w = 3.4) => `<path d="${d}" fill="${f}" stroke="${ink}" stroke-width="${w}"/>`;
const L = (d, w = 2.6, c = ink) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const sheet = (bg, inner) => `
<path d="M14 24H242V424H14Z" fill="url(#weave)" stroke="${ink}" stroke-width="2"/>
<path d="M14 24H242V56H14ZM14 388H242V424H14Z" fill="#e9dcc0" opacity=".0"/>
<path d="M25 59H231V385H25Z" fill="${gold}" stroke="${ink}" stroke-width="1.4"/>
<path d="M32 66H224V378H32Z" fill="${bg}" filter="url(#washi)"/>
<g clip-path="url(#pic)"><g filter="url(#wood)" stroke-linejoin="round" stroke-linecap="round">${inner}</g></g>
<path d="M32 66H224V378H32Z" fill="none" stroke="${ink}" stroke-width="2"/>
<rect x="8" y="14" width="240" height="13" rx="5" fill="url(#rod)" stroke="${ink}" stroke-width="2.4"/>
<rect x="12" y="418" width="232" height="17" rx="5" fill="url(#rod)" stroke="${ink}" stroke-width="2.4"/>
<rect x="2" y="414" width="16" height="25" rx="6" fill="${gold}" stroke="${ink}" stroke-width="2.4"/><rect x="238" y="414" width="16" height="25" rx="6" fill="${gold}" stroke="${ink}" stroke-width="2.4"/>`;
const both = (f) => `<g>${f}</g><g transform="translate(256,0) scale(-1,1)">${f}</g>`;
const cloud = (x, y, k = 1, c = white) =>
  `<g transform="translate(${x},${y}) scale(${k})">${S("M-60 10C-66 0 -50 -8 -42 -4C-40 -18 -18 -22 -10 -10C0 -24 26 -20 26 -6C40 -12 56 -4 50 10Z", c, 2.6)}${L("M-34 4C-28 -4 -18 -4 -14 4M4 2C10 -6 20 -5 22 3", 2)}</g>`;
const seal = (x, y) =>
  `<circle cx="${x + 8}" cy="${y + 8}" r="9" fill="${red}"/><g fill="${paper}">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${x + 8}" cy="${y + 3.6}" r="2.5" transform="rotate(${a} ${x + 8} ${y + 8})"/>`).join("")}</g>`;
// 1. a helmet
const helmet = `
${Array.from({ length: 18 }, (_, i) => {
  const a = (i * 20 * Math.PI) / 180,
    b = ((i * 20 + 10) * Math.PI) / 180;
  return `<path d="M128 226L${128 + 300 * Math.cos(a)} ${226 + 300 * Math.sin(a)}L${128 + 300 * Math.cos(b)} ${226 + 300 * Math.sin(b)}Z" fill="#c9503e" opacity=".30"/>`;
}).join("")}
${S("M56 340C84 326 172 326 200 340L214 384H42Z", "#3b2a30")}
${both(S("M78 214C60 236 46 270 42 306L74 318C82 290 90 262 98 244Z", indigo) + [0, 1, 2].map((i) => L(`M${70 - i * 9} ${236 + i * 22}C${78 - i * 8} ${246 + i * 22} ${84 - i * 6} ${249 + i * 22} ${92 - i * 5} ${252 + i * 22}`, 5, gold) + L(`M${70 - i * 9} ${236 + i * 22}C${78 - i * 8} ${246 + i * 22} ${84 - i * 6} ${249 + i * 22} ${92 - i * 5} ${252 + i * 22}`, 1.6)).join("") + S("M76 212C58 208 46 216 48 232C58 240 72 236 84 226Z", red, 3))}
${S("M92 236C94 276 104 312 128 322C152 312 162 276 164 236Z", "#2a1f28")}
${S("M98 268C106 262 116 268 128 266C140 268 150 262 158 268C158 296 146 316 128 322C110 316 98 296 98 268Z", red)}
${S("M128 258L119 282L128 288L137 282Z", "#8d221d", 2.6)}${L("M110 298C118 302 138 302 146 298", 3.2)}${S("M128 287C118 284 108 288 100 298C112 297 122 295 128 292C134 295 144 297 156 298C148 288 138 284 128 287Z", white, 2.2)}${L("M104 284C98 292 92 292 88 300M152 284C158 292 164 292 168 300", 3, white)}
${both(`${S("M102 250C108 246 117 247 121 253C116 258 106 258 102 250Z", white, 2.2)}<circle cx="113" cy="252" r="3" fill="${ink}"/>`)}
${S("M74 222C70 170 96 138 128 136C160 138 186 170 182 222C164 210 92 210 74 222Z", indigo)}
${[-38, -20, 0, 20, 38].map((x) => L(`M128 138C${128 + x * 0.9} 152 ${128 + x * 1.15} 184 ${128 + x * 1.1} 214`, 2.2, "#8fb3cc")).join("")}
${S("M70 222C92 204 164 204 186 222L190 238C160 224 96 224 66 238Z", gold)}${L("M80 224C100 214 156 214 176 224", 1.8)}
${S("M128 130l8 6l-8 8l-8 -8Z", gold, 2.4)}
${both(S("M122 212C104 198 82 170 72 84C64 110 62 138 72 164C82 190 100 208 116 222Z", gold))}
${S("M128 186a17 17 0 1 0 .1 0Z", red)}${S("M128 194a9 9 0 1 0 .1 0Z", gold, 2.2)}`;
// 2. four black ships
const ship = (x, y, k, steam = 1) => `<g transform="translate(${x},${y}) scale(${k})">
${steam ? `<path d="M4 -42C-6 -62 20 -70 10 -92C4 -108 34 -116 62 -112C50 -106 34 -102 32 -92C32 -72 14 -66 16 -42Z" fill="#4b4651" stroke="${ink}" stroke-width="2.6"/>` : L("M-1 -8V-94", 3) + L("M-17 -80H17M-19 -52H19", 2.4) + S("M-16 -80H16C19 -72 19 -62 18 -53H-18C-20 -62 -19 -72 -16 -80Z", paper, 2.4)}
${L("M-36 -8V-84M34 -8V-80", 3)}${L("M-50 -70H-22M-52 -46H-20M22 -66H46M20 -42H48", 2.4)}
${S("M-49 -70H-23C-20 -62 -20 -54 -21 -47H-51C-53 -54 -52 -62 -49 -70Z", paper, 2.4)}${S("M23 -66H45C48 -58 48 -50 47 -43H21C19 -50 20 -58 23 -66Z", paper, 2.4)}
${L("M-36 -84L-70 -12M-36 -84L0 -10M34 -80L66 -14M34 -80L4 -10", 1.3)}
${steam ? S("M3 -12V-42H17V-12Z", red, 2.6) : ""}
${S("M-76 -16L-62 -12H64L72 -18C72 2 64 20 54 26H-50C-62 18 -72 2 -76 -16Z", "#2a2631")}${L("M-64 -1H64", 3, white)}${[-44, -28, 28, 44].map((a) => `<rect x="${a - 3}" y="-4" width="7" height="6" fill="${ink}"/>`).join("")}
${steam ? S("M10 -4a15 15 0 1 0 .1 0Z", "#8a4a34", 2.6) + L("M10 -3V25M-4 11H24M0 1L20 21M20 1L0 21", 1.6) : ""}</g>`;
const wave = (y, c, c2, o = 0) => {
  let d = `M10 ${y}`;
  for (let x = 10 - o; x < 250; x += 32)
    d += `C${x + 8} ${y - 15} ${x + 22} ${y - 15} ${x + 23} ${y - 2}C${x + 19} ${y - 7} ${x + 13} ${y - 4} ${x + 16} ${y + 3}C${x + 22} ${y + 7} ${x + 28} ${y + 4} ${x + 32} ${y}`;
  let s = S(`${d}V400H10Z`, c, 2.8);
  for (let x = 10 - o; x < 250; x += 32)
    s += L(`M${x + 3} ${y + 10}C${x + 10} ${y + 1} ${x + 16} ${y + 12} ${x + 27} ${y + 12}`, 2, c2);
  return s;
};
const ships = `<path d="M176 92a22 22 0 1 0 .1 0Z" fill="${red}"/>
${S("M22 232C58 218 78 176 96 158L110 158C128 180 148 216 190 232Z", "#5d86a0", 3)}${S("M84 172C92 162 94 158 96 158L110 158C114 162 118 168 123 174L115 171L110 180L103 171L97 181L92 171Z", white, 2.4)}
<path d="M20 226H236V244H20Z" fill="#f5ead0" opacity=".75"/>
<path d="M20 240H236V400H20Z" fill="url(#sea)"/>${L("M24 240H232", 2)}${L("M40 250h18M74 254h22M180 250h24M140 256h16", 2, white)}
${ship(188, 262, 0.44, 0)}${ship(68, 268, 0.5, 0)}${wave(280, "#5f98ac", "#e9f1e6", 6)}${ship(172, 306, 0.66)}${wave(322, "#33709a", "#e9f1e6", 20)}${ship(88, 350, 0.8)}${wave(368, "#1d4a75", "#e9f1e6", 2)}`;
// 3. a castle when the sun rises
const roof = (y, w, h = 18) =>
  S(
    `M${128 - w} ${y}C${128 - w + 14} ${y - 2} ${128 - w * 0.72} ${y - h * 0.6} ${128 - w * 0.62} ${y - h}H${128 + w * 0.62}C${128 + w * 0.72} ${y - h * 0.6} ${128 + w - 14} ${y - 2} ${128 + w} ${y}C${128 + w * 0.5} ${y - 5} ${128 - w * 0.5} ${y - 5} ${128 - w} ${y}Z`,
    "#3f6f73",
    3,
  ) + L(`M${128 - w * 0.66} ${y - h * 0.45}H${128 + w * 0.66}`, 1.8, "#a6cbbf");
const wall = (y, w, h, n) =>
  S(`M${128 - w} ${y}H${128 + w}V${y + h}H${128 - w}Z`, white, 3) +
  Array.from({ length: n }, (_, i) => {
    const x = 128 - w + ((i + 0.5) * 2 * w) / n;
    return `<rect x="${x - 5}" y="${y + h * 0.34}" width="10" height="${h * 0.42}" fill="${ink}"/><path d="M${x} ${y + h * 0.34}v${h * 0.42}" stroke="${white}" stroke-width="1.6"/>`;
  }).join("");
const gable = (y, w) =>
  S(
    `M${128 - w} ${y}C${128 - w * 0.5} ${y - 4} ${128 - 6} ${y - w * 0.62} 128 ${y - w * 0.8}C${128 + 6} ${y - w * 0.62} ${128 + w * 0.5} ${y - 4} ${128 + w} ${y}Z`,
    "#3f6f73",
    3,
  ) +
  `<path d="M${128 - w * 0.4} ${y - 5}L128 ${y - w * 0.52}L${128 + w * 0.4} ${y - 5}Z" fill="${white}" stroke="${ink}" stroke-width="2"/>`;
const pine = (x, y, k) =>
  `<g transform="translate(${x},${y}) scale(${k})">${S("M-5 60C2 40 -8 24 4 0L10 2C4 26 12 42 6 60Z", "#5a3424", 2.8)}${[
    [0, 0, 26],
    [-16, 18, 24],
    [18, 26, 24],
    [-4, 38, 26],
  ]
    .map(([a, b, r]) =>
      S(
        `M${a - r} ${b + 4}C${a - r} ${b - 8} ${a - r * 0.4} ${b - 12} ${a} ${b - 12}C${a + r * 0.4} ${b - 12} ${a + r} ${b - 8} ${a + r} ${b + 4}C${a + r * 0.4} ${b + 8} ${a - r * 0.4} ${b + 8} ${a - r} ${b + 4}Z`,
        "#35604a",
        2.6,
      ),
    )
    .join("")}</g>`;
const castle = `<path d="M128 92a62 62 0 1 0 .1 0Z" fill="${red}"/>
${cloud(64, 136, 0.72)}${cloud(200, 118, 0.6)}
${wall(168, 36, 30, 3)}${roof(174, 58, 24)}${S("M92 150L84 137L100 143ZM164 150L172 137L156 143Z", gold, 2.2)}
${wall(198, 50, 32, 4)}${roof(206, 74, 22)}${gable(206, 24)}
${wall(232, 66, 36, 5)}${roof(240, 90, 22)}
${S("M58 268H198C202 292 212 314 226 330H30C44 314 54 292 58 268Z", "#8c8a86", 3.4)}
${L("M56 284H202M50 300H208M42 316H216M84 268l-4 16M116 268l-2 16M150 268l2 16M178 268l6 16M70 284l-6 16M102 284l-3 16M134 284v16M166 284l4 16M192 284l7 16M88 300l-6 16M122 300l-2 16M156 300l2 16M186 300l7 16", 2, "#55535a")}
${pine(50, 262, 0.95)}${pine(212, 272, 0.85)}
<path d="M20 328H236V400H20Z" fill="url(#sea)" stroke="${ink}" stroke-width="3"/>${L("M44 342h26M92 350h30M150 342h34M60 364h40M130 366h28M184 358h22", 2.2, white)}
${S("M96 352C108 360 148 360 160 352L154 368H104Z", "#7a4329", 2.8)}${S("M112 352V342H144V352Z", gold, 2.4)}${S("M106 342C118 338 124 332 128 328C132 332 138 338 150 342Z", red, 2.6)}`;
export const sheets = [
  sheet("url(#gray)", helmet + seal(198, 350)),
  sheet("url(#day)", ships + seal(40, 76)),
  sheet("url(#dawn)", castle + seal(40, 76)),
];
export { defs };
