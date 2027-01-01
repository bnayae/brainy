// Three kangas, the printed cloths of the coast of Tanzania: a broad border, a picture, and a word of Swahili. Each sheet is
// 256 x 448. The words: footsteps, Kilwa, unity.
export const W = 256,
  H = 448;
const defs = `
<filter id="cloth" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency=".9 .02" numOctaves="2" seed="4" result="a"/><feTurbulence type="fractalNoise" baseFrequency=".02 .9" numOctaves="2" seed="9" result="b"/><feComposite in="a" in2="b" operator="arithmetic" k2=".5" k3=".5" result="c"/><feColorMatrix in="c" type="matrix" values="0 0 0 0 .1 0 0 0 0 .04 0 0 0 0 .08 1.3 0 0 0 -.50" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".014 .004" numOctaves="2" seed="14" result="f"/><feColorMatrix in="f" type="matrix" values="0 0 0 0 1 0 0 0 0 .96 0 0 0 0 .86 1.1 0 0 0 -.58" result="g"/><feComposite in="d" in2="SourceAlpha" operator="in" result="e"/><feComposite in="g" in2="SourceAlpha" operator="in" result="h"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="e"/><feMergeNode in="h"/></feMerge></filter>
<filter id="print" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter>`;
const S = (d, f, c, w = 3) => `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${w}"/>`;
const L = (d, c, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
// The drop that so many kangas have, with a smaller one in it.
const drop = (x, y, r, k, a, b, c) =>
  `<g transform="translate(${x},${y}) rotate(${r}) scale(${k})"><path d="M0 -15C10 -13 15 -4 13 5C11 14 0 17 -7 12C-13 8 -12 0 -6 -1C-2 -2 0 2 -3 4C4 6 8 -2 4 -7C1 -11 -5 -11 -9 -8C-7 -12 -4 -15 0 -15Z" fill="${a}" stroke="${c}" stroke-width="1.6"/><circle cx="-3" cy="6" r="2.4" fill="${b}"/></g>`;
const sheet = (p, word, inner) => {
  const { field, border, a, b, line } = p;
  let d = "";
  for (let i = 0; i < 8; i++) {
    d +=
      drop(34 + i * 27, 28, i % 2 ? 180 : 0, 0.82, i % 2 ? a : b, i % 2 ? b : a, line) +
      drop(34 + i * 27, 420, i % 2 ? 0 : 180, 0.82, i % 2 ? b : a, i % 2 ? a : b, line);
  }
  for (let i = 1; i < 14; i++) {
    d +=
      drop(28, 28 + i * 28, 90 + (i % 2) * 180, 0.82, i % 2 ? b : a, i % 2 ? a : b, line) +
      drop(228, 28 + i * 28, 270 + (i % 2) * 180, 0.82, i % 2 ? a : b, i % 2 ? b : a, line);
  }
  return `<path d="M8 10C60 14 120 6 180 11C206 13 230 8 248 11C245 90 251 180 246 260C243 330 249 390 246 437C190 441 130 433 70 439C46 441 24 437 9 438C12 350 5 270 10 180C12 110 6 60 8 10Z" fill="${border}" filter="url(#cloth)"/>
<g filter="url(#print)" stroke-linejoin="round" stroke-linecap="round">${d}<path d="M46 46H210V402H46Z" fill="${field}" stroke="${line}" stroke-width="3"/><path d="M51 51H205V397H51Z" fill="none" stroke="${a}" stroke-width="2.4" stroke-dasharray="1 7"/>
<path d="M56 342H200V376H56Z" fill="#fbf4e2" stroke="${line}" stroke-width="2.6"/><text x="128" y="367" font-family="Inter" font-weight="800" font-size="23" letter-spacing="4" text-anchor="middle" fill="${line}">${word}</text>${inner}</g>
<path d="M46 46H210V402H46Z" fill="#ffffff01" filter="url(#cloth)"/>`;
};
// 1. steps in the ash of a volcano
const A = { field: "#f2b33b", border: "#2a1a1c", a: "#d8402c", b: "#f2b33b", line: "#2a1a1c" };
const foot = (x, y, r, k) =>
  `<g transform="translate(${x},${y}) rotate(${r}) scale(${k})" fill="${A.line}"><path d="M-7 -8C-9 -18 8 -20 9 -9C10 0 6 4 6 12C6 22 -6 23 -7 13C-8 4 -5 2 -7 -8Z"/><circle cx="-7" cy="-21" r="4"/><circle cx="0" cy="-24" r="2.9"/><circle cx="5.6" cy="-23" r="2.5"/><circle cx="10" cy="-20.4" r="2.1"/><circle cx="13" cy="-16.6" r="1.8"/></g>`;
const steps = `${S("M56 166L92 110L104 100H134L148 112L200 166Z", A.a, A.line)}${L("M112 102L106 130L114 148M128 102L134 128L126 150", "#f2b33b", 3.4)}${S("M104 100C96 84 84 88 82 76C82 62 102 62 106 68C110 56 134 54 138 66C152 60 164 74 154 84C146 90 138 88 134 100Z", "#fbf4e2", A.line)}
${S("M56 166H200V332H56Z", "#d9c7a0", A.line)}${L("M64 184h20M166 196h24M62 268h18M172 284h20M120 176h16M92 322h20", "#a98f63", 2.4)}
${foot(98, 312, 12, 0.92)}${foot(126, 292, 10, 0.88)}${foot(104, 262, 12, 0.8)}${foot(131, 244, 10, 0.76)}${foot(112, 220, 12, 0.66)}${foot(136, 206, 10, 0.6)}${foot(122, 189, 12, 0.5)}
${foot(156, 318, 12, 0.56)}${foot(173, 300, 10, 0.54)}${foot(158, 278, 12, 0.5)}${foot(173, 262, 10, 0.46)}${foot(160, 242, 12, 0.42)}${foot(172, 228, 10, 0.38)}${foot(162, 212, 12, 0.34)}`;
// 2. a rich city by the sea
const B = { field: "#1f6fa3", border: "#f0e6cc", a: "#1f6fa3", b: "#d9542e", line: "#12283d" };
const arch = (x, y, w, h, c) =>
  `<path d="M${x} ${y + h}V${y + w * 0.55}C${x} ${y + w * 0.2} ${x + w * 0.3} ${y + w * 0.1} ${x + w / 2} ${y}C${x + w * 0.7} ${y + w * 0.1} ${x + w} ${y + w * 0.2} ${x + w} ${y + w * 0.55}V${y + h}Z" fill="${c}"/>`;
const palm = (x, y, k) =>
  `<g transform="translate(${x},${y}) scale(${k})">${S("M-4 0C-2 -24 2 -40 0 -62L7 -62C9 -40 6 -20 6 0Z", "#8a5a34", B.line, 2.4)}${[-104, -66, -24, 24, 66, 104].map((a) => `<g transform="translate(3,-62) rotate(${a})">${S("M0 0C-8 -12 -6 -26 1 -36C8 -26 8 -12 0 0Z", "#3f8a5a", B.line, 2.2)}</g>`).join("")}</g>`;
const city = `<path d="M160 64a20 20 0 1 0 .1 0Z" fill="#f2b33b" stroke="${B.line}" stroke-width="3"/>
${palm(74, 214, 0.95)}${palm(188, 214, 0.8)}
${S("M84 156C84 132 116 132 116 156ZM100 138V126", "#fbf4e2", B.line)}${S("M118 148C118 116 158 116 158 148ZM138 124V110", "#fbf4e2", B.line)}${S("M158 158C158 138 184 138 184 158Z", "#fbf4e2", B.line)}
${S("M78 154H190V214H78Z", "#f0e0bd", B.line)}${[84, 106, 128, 150, 170].map((x, i) => arch(x, 168, i === 4 ? 14 : 17, 46, B.line)).join("")}${L("M78 162H190", B.b, 3)}
<path d="M56 214H200V332H56Z" fill="#2f8fb0" stroke="${B.line}" stroke-width="3"/>${Array.from({ length: 8 }, (_, k) => L(`M60 ${228 + k * 13}q8 -7 16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t8 0`, "#bfe3e6", 2.4)).join("")}
<g transform="translate(124,300)">${L("M0 0V-74", B.line, 4)}${S("M-22 -12L-6 -88C18 -70 42 -42 46 -12C22 -4 -2 -4 -22 -12Z", "#fbf4e2", B.line)}${L("M-26 -6L-4 -94", B.line, 3.4)}${L("M-12 -44C8 -42 24 -40 36 -38M-17 -26C6 -22 26 -20 43 -24", B.b, 3)}${S("M-46 -8C-36 -2 32 -2 50 -14C48 12 36 22 24 24H-28C-38 18 -44 6 -46 -8Z", "#8a4a2a", B.line)}${L("M-40 4H42", "#f2b33b", 2.6)}</g>`;
// 3. two kinds of earth in one bowl
const C = { field: "#f6efd9", border: "#1f7a4d", a: "#f2c23b", b: "#fbf4e2", line: "#14291f" };
const hand = (s, soil, skin) =>
  `<g transform="translate(128,0) scale(${s},1)">${S("M76 104C66 108 52 118 40 134C34 140 24 146 20 152C22 160 32 160 42 154C36 162 30 166 30 172C38 176 50 168 58 160C66 150 74 142 78 140Z", skin, C.line)}${L("M42 154C48 150 52 146 56 142M50 140C44 144 38 148 32 150", C.line, 2.2)}<path d="M26 166C20 186 14 204 10 226H26C28 204 34 188 42 172Z" fill="${soil}" stroke="${C.line}" stroke-width="2.4"/>${[
    [16, 190],
    [30, 196],
    [14, 210],
    [24, 184],
    [20, 214],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3" fill="${C.line}"/>`)
    .join("")}</g>`;
const union = `<clipPath id="field"><rect x="54" y="54" width="148" height="284"/></clipPath><g clip-path="url(#field)">${Array.from(
  { length: 16 },
  (_, i) => {
    const a = Math.PI * (1 + (i + 0.5) / 16);
    return `<path d="M128 232L${128 + 130 * Math.cos(a - 0.05)} ${232 + 168 * Math.sin(a - 0.05)}L${128 + 130 * Math.cos(a + 0.05)} ${232 + 168 * Math.sin(a + 0.05)}Z" fill="${C.a}" opacity=".75"/>`;
  },
).join("")}</g>
${hand(1, "#b0502c", "#6b4026")}${hand(-1, "#4a3328", "#6b4026")}
<path d="M92 236C104 218 118 222 128 226V246H92Z" fill="#4a3328" stroke="${C.line}" stroke-width="2.4"/><path d="M164 236C152 218 138 222 128 226V246H164Z" fill="#b0502c" stroke="${C.line}" stroke-width="2.4"/>
${S("M72 238H184C186 282 164 314 128 314S70 282 72 238Z", "#d99a4a", C.line, 3.6)}${L("M74 250H182", C.line, 2.4)}${L("M76 262l9 12l9 -12l9 12l9 -12l9 12l9 -12l9 12l9 -12l9 12l9 -12l9 12l6 -9", "#1f7a4d", 3.4)}${L("M84 284H172", C.line, 2.4)}${S("M104 312H152L158 326H98Z", "#b0502c", C.line)}
${S("M56 326H200V334H56Z", "#1f7a4d", C.line, 2.4)}`;
export const sheets = [sheet(A, "NYAYO", steps), sheet(B, "KILWA", city), sheet(C, "UMOJA", union)];
export { defs };
