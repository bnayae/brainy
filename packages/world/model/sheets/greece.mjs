// Three painted tiles of clay, as in old Greece: black figures on clay. Each sheet is 256 x 448.
export const W = 256;
export const H = 448;
const clay = "#d9783c";
const black = "#1c1412";
const white = "#f6e6c8";
const wine = "#7e2a22";
export const defs = `
<linearGradient id="fired" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e58f52"/><stop offset=".5" stop-color="#d9783c"/><stop offset="1" stop-color="#b85a28"/></linearGradient>
<filter id="tile" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="4" seed="6" result="a"/><feColorMatrix in="a" type="matrix" values="0 0 0 0 .35 0 0 0 0 .13 0 0 0 0 .04 1.5 0 0 0 -.62" result="b"/><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="2" result="c"/><feColorMatrix in="c" type="matrix" values="0 0 0 0 .2 0 0 0 0 .07 0 0 0 0 .02 1 0 0 0 -.46" result="d"/><feComposite in="b" in2="SourceAlpha" operator="in" result="e"/><feComposite in="d" in2="SourceAlpha" operator="in" result="f"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="e"/><feMergeNode in="f"/></feMerge></filter>
<filter id="slip" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="12" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="g"/><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="4" seed="31" result="w"/><feColorMatrix in="w" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.6 0 0 0 2.5" result="m"/><feComposite in="g" in2="m" operator="in"/></filter>`;
const fill = (d, c = black) => `<path d="${d}" fill="${c}"/>`;
/** What is scratched into the black, so that the clay shows. */
const cut = (d, w = 2) => `<path d="${d}" fill="none" stroke="${clay}" stroke-width="${w}"/>`;
const line = (d, w = 3, c = black) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const key = (y) => {
  let s = `M28 ${y}H228M28 ${y + 28}H228`;
  for (let x = 32; x < 222; x += 24)
    s += `M${x} ${y + 22}V${y + 6}H${x + 18}V${y + 20}H${x + 7}V${y + 12}H${x + 12}M${x} ${y + 22}H${x + 1}`;
  return line(s, 3.2);
};
const tongues = (y) =>
  Array.from({ length: 17 }, (_, i) =>
    fill(`M${30 + i * 12} ${y}h8v9a4 5 0 0 1 -8 0Z`, i % 2 ? wine : black),
  ).join("");
const sheet = (
  inner,
) => `<path fill-rule="evenodd" d="M12 14C90 10 170 11 244 13C247 150 246 300 243 434C170 438 90 437 13 435C9 300 10 150 12 14ZM54 24a5 5 0 1 0 .1 0ZM202 24a5 5 0 1 0 .1 0Z" fill="url(#fired)" stroke="#7a3516" stroke-width="3" filter="url(#tile)"/>
<g filter="url(#slip)" stroke-linecap="round" stroke-linejoin="round">${key(46)}${tongues(82)}${key(382)}<path d="M28 368H228" stroke="${black}" stroke-width="4"/>${inner}</g>`;
/** Somebody who runs to the right, as on a vase. */
const runner = (x, y, k, skin = black) => `<g transform="translate(${x},${y}) scale(${k})">
${fill("M-6 -104C2 -116 18 -114 20 -102C25 -99 24 -96 20 -95C20 -88 16 -85 9 -86L8 -78H-3L-4 -88C-9 -92 -9 -99 -6 -104Z", skin)}
${fill("M-5 -80C6 -84 16 -78 18 -66C20 -50 16 -36 12 -28L-10 -28C-14 -44 -14 -70 -5 -80Z", skin)}
${fill("M14 -74C28 -66 34 -56 46 -62L56 -76L62 -72L52 -52C40 -44 24 -52 14 -60Z", skin)}${fill("M-6 -74C-20 -66 -30 -54 -28 -44L-44 -32L-40 -26L-20 -40C-18 -50 -10 -56 -2 -60Z", skin)}
${fill("M12 -32C30 -32 44 -24 44 -14L40 14L52 20L50 26H32L30 -8C18 -8 6 -12 -2 -20Z", skin)}${fill("M-10 -34C-16 -18 -18 -6 -30 2L-52 0L-58 10L-64 6L-58 -10L-32 -12C-28 -22 -20 -32 -10 -34Z", skin)}
${cut("M2 -106C-2 -102 -4 -98 -3 -93M14 -101h4M-2 -70C4 -66 10 -66 14 -70M0 -52C4 -48 8 -48 12 -50M2 -38h8M28 -24C34 -20 36 -16 34 -8M-22 -14C-26 -10 -30 -8 -34 -6")}${line("M-7 -102C0 -110 12 -110 18 -106", 3, wine)}</g>`;
// 1. the race at Olympia
const race = `${fill("M44 116H212V126H44ZM50 130H206V136H50Z")}${[58, 92, 126, 160, 194].map((x) => `${fill(`M${x - 9} 136H${x + 9}V142H${x - 9}ZM${x - 6} 142H${x + 6}L${x + 7} 232H${x - 7}ZM${x - 10} 232H${x + 10}V238H${x - 10}Z`)}${cut(`M${x - 2} 146V228M${x + 2.5} 146V228`, 1.5)}`).join("")}${fill("M44 116L128 98L212 116Z")}${cut("M66 113L128 101L190 113", 1.6)}
${runner(78, 346, 0.74)}${runner(134, 346, 0.74, wine)}${runner(188, 346, 0.74)}
${line("M34 262C60 254 84 268 110 258S170 268 222 256", 2.4, wine)}`;
// 2. two shields against each other
const shield = (x, y, r, inner) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${black}"/><circle cx="${x}" cy="${y}" r="${r - 5}" fill="none" stroke="${clay}" stroke-width="2"/>${inner}`;
const hoplite = (x, s, emblem, c) => `<g transform="translate(${x},0) scale(${s},1)">
${fill("M-12 232L-22 300L-34 352L-40 366H-18L-16 354L-2 304L6 270L16 306L22 352L20 366H44L40 358L34 352L34 300L26 232Z")}${cut("M-28 320C-24 326 -18 326 -12 322M24 318C28 324 32 324 34 320M-30 340L-16 344M24 340H34", 1.8)}
${fill("M-18 176H26L32 244H-22Z", c)}${line("M-18 226L-20 244M-8 226V244M4 226V244M16 226V244M28 226L30 244", 2, black)}
${fill("M-8 136C-8 120 20 116 26 132L28 152L22 154L22 168H4L-4 166C-10 156 -10 146 -8 136Z")}${cut("M8 142H24M18 142V160M-4 150C0 158 2 162 4 166", 2)}
${fill("M-16 168C-28 148 -26 112 2 106C22 104 32 114 32 124C22 118 8 118 0 126C-8 136 -10 152 -8 168Z", wine)}${cut("M-18 146L-10 148M-16 130L-6 136M-6 116L0 126M10 110L12 119", 1.8)}
${line("M-52 168L74 128", 5)}${fill("M70 124L92 120L76 136Z")}${fill("M-18 178L-38 164L-30 156L-6 172Z")}
${shield(14, 204, 32, "")}<g transform="translate(14,204) scale(${s},1)">${emblem}</g></g>`;
const war = `${hoplite(72, 1, `<path d="M-14 8C-4 12 10 10 16 0C10 -4 4 -4 0 -2C2 -10 -4 -16 -10 -14C-14 -12 -14 -8 -18 -7C-14 -4 -12 -2 -12 2Z" fill="${clay}"/><circle cx="-10" cy="-9" r="1.8" fill="${black}"/>`, white)}
${hoplite(186, -1, `<path d="M0 -16L5 -5L16 0L5 5L0 16L-5 5L-16 0L-5 -5Z" fill="${clay}"/>`, wine)}
${[54, 90, 128, 166, 202].map((x) => `<path d="M${x} 104l4 6l-4 6l-4 -6Z" fill="${wine}"/>`).join("")}`;
// 3. a ship and a flag of freedom
const free = `${Array.from({ length: 9 }, (_, i) => {
  const a = Math.PI * (1 + (i + 0.5) / 9);
  const p = (r, d) => `${128 + r * Math.cos(a + d)} ${190 + r * 0.9 * Math.sin(a + d)}`;
  return fill(`M${p(34, -0.05)}L${p(i % 2 ? 78 : 92, 0)}L${p(34, 0.05)}Z`, i % 2 ? wine : black);
}).join("")}
<g transform="translate(0,-4)">${line("M128 322V134", 5)}${line("M76 322V176M182 322V168", 4)}${fill("M128 134L96 142L128 152Z", wine)}
${fill("M90 176C104 170 152 170 166 176C174 196 174 216 166 236C146 228 110 228 90 236C82 216 82 196 90 176Z", white)}${line("M90 176C104 170 152 170 166 176C174 196 174 216 166 236C146 228 110 228 90 236C82 216 82 196 90 176Z", 3)}${fill("M122 180H134V198H152V210H134V229H122V210H104V198H122Z")}
${fill("M84 246C104 240 152 240 172 246C178 260 178 274 172 290C152 284 104 284 84 290C78 274 78 260 84 246Z", white)}${line("M84 246C104 240 152 240 172 246C178 260 178 274 172 290C152 284 104 284 84 290C78 274 78 260 84 246Z", 3)}
${fill("M72 178L42 284L72 276Z")}${cut("M66 200L52 272", 1.6)}${fill("M186 172C200 200 204 240 200 282L186 276Z")}${cut("M190 196C196 220 198 244 196 268", 1.6)}
${fill("M30 300C46 306 56 312 76 312H186C204 310 214 302 226 292C224 322 210 342 190 348H76C52 342 36 324 30 300Z")}${cut("M48 318H212M60 330H202", 2)}${[78, 100, 122, 144, 166, 188].map((x) => `<path d="M${x} 320h7v6h-7Z" fill="${clay}"/>`).join("")}</g>
${line("M32 350q8 -9 16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0", 3.4)}${line("M32 360q8 -8 16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0", 2.4, wine)}`;
export const sheets = [race, war, free].map(sheet);
