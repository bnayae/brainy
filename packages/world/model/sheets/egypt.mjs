// Three papyri of Egypt. Each sheet is 256 x 448.
export const W = 256,
  H = 448;
const ink = "#2a1710",
  red = "#b0432a",
  blue = "#2c7690",
  green = "#5c8f62",
  gold = "#dfa63c",
  white = "#fbf3dc",
  skin = "#b5653a",
  deep = "#7c2c1c";
const defs = `
<filter id="pap" x="-5%" y="-5%" width="110%" height="110%">
 <feTurbulence type="fractalNoise" baseFrequency="0.006 0.32" numOctaves="3" seed="4" result="a"/>
 <feTurbulence type="fractalNoise" baseFrequency="0.22 0.005" numOctaves="3" seed="9" result="b"/>
 <feComposite in="a" in2="b" operator="arithmetic" k1="0" k2=".55" k3=".55" k4="0" result="c"/>
 <feColorMatrix in="c" type="matrix" values="0 0 0 0 .36  0 0 0 0 .20  0 0 0 0 .07  1.5 0 0 0 -.50" result="d"/>
 <feComposite in="d" in2="SourceAlpha" operator="in" result="e"/>
 <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="e"/></feMerge></filter>
<filter id="fray" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".05 .09" numOctaves="3" seed="3"/><feDisplacementMap in="SourceGraphic" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="hand" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="g"/>
 <feTurbulence type="fractalNoise" baseFrequency=".14 .5" numOctaves="3" seed="5" result="w"/><feColorMatrix in="w" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.9 0 0 0 2.0" result="m"/><feComposite in="g" in2="m" operator="in"/></filter>
<linearGradient id="sheet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1dca4"/><stop offset=".5" stop-color="#e9cd8c"/><stop offset="1" stop-color="#d9b46c"/></linearGradient>`;
const band = (y) => {
  let s = `<rect x="22" y="${y}" width="212" height="14" fill="${white}" stroke="${ink}" stroke-width="2.4"/>`;
  const cs = [blue, red, green, red];
  for (let i = 0; i < 14; i++)
    s += `<rect x="${25 + i * 15}" y="${y + 2}" width="11" height="10" fill="${cs[i % 4]}" stroke="${ink}" stroke-width="1.3"/>`;
  return s;
};
const sheet = (inner) =>
  `<g filter="url(#fray)"><path d="M7 8H249V440H7Z" fill="url(#sheet)" filter="url(#pap)"/></g><g filter="url(#hand)" stroke-linejoin="round" stroke-linecap="round">${band(24)}${band(410)}${inner}</g>`;
const S = (d, f, w = 4) => `<path d="${d}" fill="${f}" stroke="${ink}" stroke-width="${w}"/>`;
const L = (d, w = 3, c = ink) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
// 1. one king with the two crowns in one
const king = `<g transform="translate(-10,24)">
${S("M30 372C34 322 66 300 96 292L150 292C186 300 222 322 228 372Z", skin)}
${S("M62 372C62 330 84 306 104 296L148 296C172 306 196 330 198 372Z", gold)}
${[
  [74, 368, 112, 311, 142, 311, 186, 368, blue],
  [88, 372, 116, 324, 140, 324, 172, 372, red],
  [102, 372, 121, 338, 136, 338, 157, 372, green],
]
  .map(([a, b, c, d, e, f, g, h, k]) =>
    S(
      `M${a} ${b}C${a + 4} ${(b + d) / 2} ${c - 8} ${d + 6} ${c} ${d}L${e} ${f}C${e + 8} ${f + 6} ${g - 4} ${(h + f) / 2} ${g} ${h}Z`,
      k,
      3,
    ),
  )
  .join("")}
${S("M98 250L98 304C112 318 138 318 148 302L146 286Z", skin)}
${S("M96 205L160 205C161 216 161 224 163 232C167 241 174 249 179 255C180 260 174 262 168 262C172 266 173 269 167 271C172 274 171 279 166 280C168 286 168 292 160 296C148 300 128 296 112 284L98 262Z", skin)}
${S("M152 297L166 295L172 340L160 343Z", "#31556b", 3)}
${S("M104 168C88 120 104 88 118 66C118 42 148 42 148 66C158 92 170 130 166 170Z", white)}
${L("M118 66C126 71 140 71 148 66", 2.5)}
${S("M163 214C167 198 172 180 172 164L106 164C96 140 88 106 84 74L64 78C66 120 72 210 70 268C82 276 96 272 104 262C108 246 112 234 122 226Z", red)}
${L("M118 164C128 138 150 112 176 104C194 98 204 116 190 122C182 125 177 117 183 113", 5, ink)}${L("M118 164C128 138 150 112 176 104C194 98 204 116 190 122C182 125 177 117 183 113", 1.8, gold)}
${S("M122 226L163 214L163 222L126 234Z", gold, 2.6)}
${S("M161 218C170 214 172 204 166 196C160 186 168 178 176 182C182 185 184 194 180 202C180 212 172 220 162 222Z", gold, 3)}
<circle cx="175" cy="188" r="2" fill="${ink}"/>
${S("M101 244C94 240 90 250 94 260C98 268 106 266 107 258Z", skin, 3)}
${S("M126 240C136 231 150 232 159 241C150 247 136 248 126 240Z", white, 3)}<circle cx="145" cy="240" r="5.4" fill="${ink}"/>
${L("M126 240C120 241 114 242 109 241", 4)}${L("M124 230C136 222 150 222 160 229", 4.5)}
${L("M158 271C162 273 165 272 168 271", 3)}
</g>`;
// 2. two kings and the words of the peace between them
const man = (x, f, skinc, robe, hat) => `<g transform="translate(${x},0) scale(${f},1)">
${robe}
${S("M-8 196C-22 200 -24 214 -20 250L14 250C18 222 16 204 8 196Z", skinc, 3.2)}
${S("M-18 210C-22 232 -16 246 -4 252L4 246C-8 238 -12 226 -8 212Z", skinc, 3)}
${S("M6 206C18 214 28 222 44 222L46 232C28 234 12 228 0 220Z", skinc, 3)}
${S("M-16 199C-6 212 10 212 16 199C8 193 -8 193 -16 199Z", gold, 3)}
${S("M-8 184L-7 200L8 200L8 186Z", skinc, 2.6)}
${S("M-13 160L13 160C14 166 15 170 19 176C19 179 16 179 15 180C16 184 15 189 10 190C2 191 -6 188 -12 182Z", skinc, 3.2)}
${L("M3 170L12 170", 3.4)}${hat}</g>`;
const peace = `<g transform="translate(0,8)">
${S("M128 62a19 19 0 1 0 .1 0Z", red, 3.6)}
${[-1, 1].map((s) => `<g transform="translate(128,82) scale(${s},1)">${S("M18 -6C44 -16 72 -12 92 0C78 2 70 4 62 10C52 8 44 12 38 16C30 12 24 12 17 12Z", blue, 3)}${L("M20 2C44 -4 66 -4 84 0M36 14L34 1M54 11L50 -2M70 5L66 -4", 2)}</g>`).join("")}
${man(64, 1, skin, S("M-20 248L16 248L26 306L-22 306Z", white, 3.2) + L("M0 250L6 304M-8 250L-8 304M8 250L16 304", 1.8) + S("M-14 306L-16 356L8 360L8 352L-4 348L-2 306ZM4 306L8 348L30 356L30 348L18 342L18 306Z", skin, 3), `${S("M-20 190C-26 168 -24 142 -4 130C12 134 20 146 15 162C8 164 0 166 -6 172C-8 182 -12 190 -20 190Z", blue, 3.2)}<g fill="${gold}"><circle cx="-10" cy="150" r="1.8"/><circle cx="-2" cy="144" r="1.8"/><circle cx="-14" cy="164" r="1.8"/><circle cx="2" cy="154" r="1.8"/><circle cx="-16" cy="178" r="1.8"/></g>${S("M14 160C20 156 16 150 20 146", gold, 3)}`)}
${man(192, -1, "#c98a5a", S("M-22 226L16 226C24 270 30 320 30 352L-28 352C-28 310 -28 264 -22 226Z", green, 3.2) + L("M-26 340L30 340M-26 328L29 328", 2.6, gold) + S("M-20 352L-20 360L10 360L8 352ZM10 352L12 360L36 360L28 352Z", deep, 3), S("M-14 166C-14 142 -4 118 4 112C12 124 16 146 15 163Z", gold, 3.2) + L("M-12 152L14 150M-8 136L11 135", 2.2) + S("M14 180C17 188 14 200 6 204C-2 200 -8 192 -9 184C-2 190 8 190 14 180Z", ink, 2))}
${S("M108 206H148V262H108Z", "#e7e2d4", 3.6)}${[216, 226, 236, 246, 254].map((y, i) => L(`M114 ${y}h${[28, 24, 28, 18, 26][i]}`, 2.6)).join("")}${L("M120 212v46M136 212v46", 1.2)}
${L("M26 368H230", 3.4)}${Array.from({ length: 10 }, (_, i) => L(`M${34 + i * 20} 368l5 12M${44 + i * 20} 368l-5 12`, 2.2, green)).join("")}
</g>`;
// 3. a way of water from sea to sea
const waves = (y0, y1, x0 = 24, x1 = 232) => {
  let s = "";
  for (let y = y0, k = 0; y < y1; y += 13, k++) {
    let d = `M${x0} ${y}`;
    for (let x = x0; x < x1; x += 9) d += `l4.5 ${k % 2 ? -5 : 5}l4.5 ${k % 2 ? 5 : -5}`;
    s += L(d, 2.6, k % 2 ? "#cfe6e4" : "#14485c");
  }
  return s;
};
const palm = (x, y, k = 1) =>
  `<g transform="translate(${x},${y}) scale(${k})">${S("M-4 0C-2 -18 -1 -30 1 -44L7 -44C7 -28 6 -14 7 0Z", deep, 2.6)}${[-72, -38, 0, 38, 72].map((a) => `<g transform="translate(4,-44) rotate(${a})">${S("M0 0C-7 -12 -5 -24 0 -32C6 -24 7 -12 0 0Z", green, 2.6)}</g>`).join("")}<circle cx="0" cy="-40" r="3.6" fill="${red}"/><circle cx="9" cy="-40" r="3.6" fill="${red}"/></g>`;
const canal = `
<clipPath id="in"><rect x="22" y="38" width="212" height="372"/></clipPath><g clip-path="url(#in)">
<path d="M18 36H238V120C206 134 184 112 156 124L152 128C146 186 148 262 144 322C172 332 196 318 238 332V412H18V330C50 320 76 334 108 322C112 262 110 190 104 128C80 114 50 132 18 118Z" fill="${blue}" stroke="${ink}" stroke-width="5"/>
${waves(50, 112)}${waves(342, 410)}${L("M118 142l6 -5l6 5l6 -5M118 160l6 -5l6 5l6 -5M117 292l6 -5l6 5l6 -5M116 308l6 -5l6 5l6 -5", 2.6, "#cfe6e4")}
${palm(56, 212, 1.05)}${palm(84, 306, 0.85)}
${S("M168 226L186 184L198 200L212 168L238 226Z", "#c9794a", 3.4)}${L("M212 168L216 190L208 204M186 184L190 204", 2.2, deep)}${S("M172 306L190 276L204 290L216 272L238 306Z", "#c9794a", 3.2)}${L("M190 276L194 292M216 272L220 290", 2.2, deep)}${S("M34 262L52 232L70 262Z", gold, 3)}${L("M52 232L57 262", 2)}
<g fill="${deep}" opacity=".55">${[
  [40, 150],
  [70, 158],
  [88, 182],
  [182, 150],
  [222, 146],
  [180, 256],
  [176, 304],
  [220, 236],
  [40, 300],
  [86, 252],
  [196, 142],
]
  .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2"/>`)
  .join("")}</g></g>
<g transform="translate(128,246) scale(1.3)">
${S("M-34 -4C-30 18 -18 26 0 26C18 26 30 18 36 -10L26 -4Z", deep, 3.6)}${L("M-32 3H33", 2.4, gold)}
${S("M-3 -4V-22H9V-4Z", ink, 2)}${S("M-4 -22H10V-27H-4Z", red, 2.4)}
${L("M-20 -4V-66M22 -4V-60", 3.4)}
${S("M-20 -64C-8 -58 -6 -40 -8 -28L-20 -28ZM-22 -62C-34 -52 -36 -40 -34 -30L-22 -30Z", white, 3)}${S("M22 -58C34 -50 36 -38 34 -26L22 -26Z", white, 3)}
${S("M-20 -66L-34 -71L-20 -76Z", red, 2.4)}
${L("M4 -31C2 -42 14 -44 12 -54C10 -64 20 -66 22 -74", 4, "#6d5a4c")}</g>`;
export const sheets = [king, peace, canal].map(sheet);
export { defs };
