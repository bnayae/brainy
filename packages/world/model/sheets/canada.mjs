// Three prints from a cut stone, hung up to dry: large plain shapes in a few colours. Each sheet is 256 x 448.
export const W = 256;
export const H = 448;
const ink = "#22262e";
const sea = "#2f6f86";
const rust = "#b9502f";
const ochre = "#e0a341";
const ice = "#bcd6dc";
export const defs = `
<linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f9f5ea"/><stop offset="1" stop-color="#e9e2d0"/></linearGradient>
<filter id="stone" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.4" xChannelSelector="R" yChannelSelector="G" result="g"/><feTurbulence type="fractalNoise" baseFrequency=".34" numOctaves="3" seed="21" result="w"/><feColorMatrix in="w" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -4 0 0 0 3.05" result="m"/><feComposite in="g" in2="m" operator="in"/></filter>
<filter id="sheet" x="-5%" y="-3%" width="112%" height="108%"><feDropShadow dx="1.5" dy="3" stdDeviation="2.4" flood-color="#1c1a18" flood-opacity=".5"/></filter>`;
const fill = (d, c = ink) => `<path d="${d}" fill="${c}"/>`;
const line = (d, w = 3, c = ink) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const sheet = (
  inner,
) => `<path d="M0 20C80 27 176 27 256 20" fill="none" stroke="#6f6658" stroke-width="4"/><path d="M14 26C90 30 166 30 242 26C245 160 243 300 244 436C166 438 90 437 12 436C14 300 11 160 14 26Z" fill="url(#paper)" stroke="#b9ae97" stroke-width="1" filter="url(#sheet)"/>
<g filter="url(#stone)" stroke-linecap="round" stroke-linejoin="round">${inner}</g>${[48, 198].map((x) => `<path d="M${x} 10h10l2 30h-14Z" fill="#d8b47e" stroke="#6b4a2a" stroke-width="1.5"/><path d="M${x + 5} 20v20" stroke="#6b4a2a" stroke-width="1.5"/>`).join("")}`;
// 1. a peace that is signed with pictures
const person = (a, c) => {
  const [x, y] = [128 + 78 * Math.cos(a), 176 + 86 * Math.sin(a)];
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${((a * 180) / Math.PI - 90).toFixed(1)})">${fill("M-20 16C-22 -8 -12 -18 0 -18S22 -8 20 16C10 22 -10 22 -20 16Z", c)}${fill("M-9 -18C-11 -34 11 -34 9 -18C6 -10 -6 -10 -9 -18Z")}${line("M-10 2C-4 -4 4 -4 10 2", 2, "#f4eedf")}</g>`;
};
const peace = `${Array.from({ length: 10 }, (_, i) => person((i / 10) * 6.283 + 0.31, [sea, rust, ochre][i % 3])).join("")}
${fill("M128 140C146 158 144 170 138 184C150 180 150 170 148 166C160 184 152 204 128 204S96 184 108 168C108 176 112 182 118 182C112 168 118 152 128 140Z", rust)}${fill("M128 168C138 180 136 194 128 196S118 184 128 168Z", ochre)}${line("M98 206L158 196M100 196L156 208", 6)}
${fill("M34 306C96 298 160 314 222 304V404C160 414 96 398 34 406Z", ochre)}${fill("M40 313C96 305 160 321 216 311V397C160 407 96 391 40 399Z", "#f6eed8")}
${line("M52 328H116M52 338H108M140 330H204M140 340H196", 2, "#6f6658")}
${line("M68 388C66 374 74 366 82 368C92 370 92 358 88 352C86 346 92 342 96 346L106 350L95 352M74 388L76 400M84 370L86 386L92 387", 3.6)}
${line("M122 372C130 360 146 362 150 372C146 382 130 384 122 372L112 364M122 372L112 382M143 369h.5", 3.4)}
${line("M168 384C164 366 176 356 188 358C200 360 202 374 194 384M172 384V392M190 384V392M168 364L162 356M172 359L170 349M188 358L190 348M196 362L204 355", 3.4)}`;
// 2. three parts that join
const join = `${fill("M32 62H224V250H32Z", ice)}${[84, 112, 222].map((y) => line(`M40 ${y}q12 -8 24 0t24 0t24 0t24 0t24 0t24 0t24 0`, 2.4, sea)).join("")}
${fill("M36 142C60 118 92 120 112 128L110 152C124 146 128 166 110 164L112 204C84 214 52 208 40 190C32 176 30 156 36 142Z", rust)}
${fill("M116 127C140 116 160 122 172 128L170 148C186 144 188 164 170 162L172 204C152 212 132 210 117 205L115 170C132 172 134 144 115 147Z", ochre)}
${fill("M177 130C196 132 214 146 216 164C216 184 200 198 177 203L175 168C192 168 194 142 175 143Z", sea)}
${[
  [62, 176],
  [84, 190],
  [136, 190],
  [156, 180],
  [198, 180],
]
  .map(
    ([x, y]) =>
      `${fill(`M${x} ${y - 30}L${x + 11} ${y - 6}H${x - 11}ZM${x} ${y - 20}L${x + 13} ${y + 6}H${x - 13}Z`)}`,
  )
  .join("")}
${Array.from({ length: 10 }, (_, i) => fill(`M${38 + i * 19} 398h9v14h-9Z`, rust)).join("")}${line("M34 398H222", 6)}
<g transform="translate(0,-18)">${fill("M58 356H150V392H58Z")}${fill("M150 340H194V392H150Z")}${fill("M68 334H80L84 356H64Z")}${fill("M158 350H184V368H158Z", ochre)}${fill("M50 392L58 372V392Z", ochre)}${[82, 116, 172].map((x) => `<circle cx="${x}" cy="398" r="13" fill="${ink}"/><circle cx="${x}" cy="398" r="6" fill="${ochre}"/>`).join("")}
${fill("M72 328C66 312 84 308 92 314C100 300 122 304 122 316C138 312 142 328 130 332C112 336 92 328 80 332Z", ice)}</g>`;
// 3. our land
const land = `${fill("M32 62H224V252H32Z", ochre)}${fill("M88 196C88 142 168 142 168 196Z", rust)}${Array.from(
  { length: 9 },
  (_, i) => {
    const a = Math.PI * (1 + (i + 0.5) / 9);
    const p = (r) => `${(128 + r * Math.cos(a)).toFixed(1)} ${(196 + r * Math.sin(a)).toFixed(1)}`;
    return line(`M${p(56)}L${p(i % 2 ? 78 : 92)}`, 6, rust);
  },
).join("")}
${fill("M32 196H224V404H32Z", ice)}${fill("M32 196L64 180L92 196L124 186L150 196L190 176L224 196V216H32Z", "#f9f5ea")}
${fill("M32 300C60 290 74 306 96 300L90 404H32ZM112 312C140 300 190 314 224 302V404H104Z", "#f9f5ea")}${line("M96 300L90 404M112 312L104 404", 3, sea)}
${fill("M60 236C64 226 76 222 88 224C90 216 100 216 101 225C112 230 124 236 138 236C164 232 190 240 194 264C198 276 196 290 196 306H174L172 286C160 290 144 290 132 286L134 306H112L108 282C100 272 98 262 96 254C86 256 72 252 62 246C56 244 56 240 60 236Z", "#fbf8ef")}${line("M60 236C64 226 76 222 88 224C90 216 100 216 101 225C112 230 124 236 138 236C164 232 190 240 194 264C198 276 196 290 196 306H174L172 286C160 290 144 290 132 286L134 306H112L108 282C100 272 98 262 96 254C86 256 72 252 62 246C56 244 56 240 60 236ZM82 236h.5M64 246H74M118 264C122 272 122 280 120 288M172 262C180 268 182 276 180 284", 4)}${fill("M58 235L68 232L66 241H58Z")}
${[
  [150, 372, 1],
  [186, 352, 0.8],
]
  .map(
    ([x, y, s]) =>
      `<g transform="translate(${x},${y}) scale(${s})">${fill("M-22 14H-8V-4H8V14H22V22H-22ZM-24 -14H24V-4H-24ZM-8 -26H8V-14H-8ZM-6 -42C-8 -42 8 -42 8 -40V-28H-8Z", rust)}</g>`,
  )
  .join("")}`;
export const sheets = [peace, join, land].map(sheet);
