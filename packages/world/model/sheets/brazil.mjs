// Three booklets of cordel, with pictures like from a cut of wood. Each sheet is 256 x 448.
export const W = 256,
  H = 448;
const ink = "#17130f";
const defs = `
<filter id="paper" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency=".35" numOctaves="3" seed="4" result="a"/><feColorMatrix in="a" type="matrix" values="0 0 0 0 .2 0 0 0 0 .12 0 0 0 0 .05 .8 0 0 0 -.34" result="d"/><feComposite in="d" in2="SourceAlpha" operator="in" result="e"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="e"/></feMerge></filter>
<filter id="cut" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency=".05 .09" numOctaves="2" seed="17" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="g"/><feTurbulence type="fractalNoise" baseFrequency=".03 .6" numOctaves="2" seed="8" result="w"/><feColorMatrix in="w" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3 0 0 0 2.5" result="m"/><feComposite in="g" in2="m" operator="in"/></filter>`;
const sheet = (paper, light, inner) => {
  const full = (d) => `<path d="${d}" fill="${ink}"/>`,
    lit = (d) => `<path d="${d}" fill="${light}"/>`,
    cut = (d, w = 3) => `<path d="${d}" fill="none" stroke="${light}" stroke-width="${w}"/>`,
    line = (d, w = 3) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}"/>`;
  return `<path d="M20 20L246 14L250 434L24 440Z" fill="#00000055"/><path d="M14 16L240 12L244 430L16 434Z" fill="${light}" stroke="${ink}" stroke-width="1.6" filter="url(#paper)"/><path d="M8 12H236V430H8Z" fill="${paper}" stroke="${ink}" stroke-width="2" filter="url(#paper)"/><path d="M15 14V428" stroke="#00000033" stroke-width="3"/>
<g filter="url(#cut)" stroke-linecap="round" stroke-linejoin="round">${full("M26 34H220V42H26ZM26 48H220V51H26ZM26 400H220V408H26ZM26 392H220V395H26Z")}${Array.from({ length: 9 }, (_, i) => `<path d="M${38 + i * 21} 60l8 8l-8 8l-8 -8Z" fill="${ink}"/>`).join("")}<path d="M26 86H220V382H26Z" fill="${ink}"/><g transform="translate(123,0)">${inner({ full, lit, cut, line })}</g></g>`;
};
const rays = (lit, x, y, r, n = 20, a0 = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((a0 + (i * 360) / n) * Math.PI) / 180,
      b = 0.05;
    return lit(
      `M${x + r * Math.cos(a - b)} ${y + r * Math.sin(a - b)}L${x + (r + (i % 2 ? 24 : 40)) * Math.cos(a)} ${y + (r + (i % 2 ? 24 : 40)) * Math.sin(a)}L${x + r * Math.cos(a + b)} ${y + r * Math.sin(a + b)}Z`,
    );
  }).join("");
// 1. ships come, and somebody stands on the shore already
const ships = ({ full, lit, cut, line }) => `${lit("M52 122a19 19 0 1 0 .1 0Z")}${rays(lit, 52, 141, 25, 18)}
${Array.from({ length: 6 }, (_, k) => cut(`M-92 ${232 + k * 11}q8 -8 16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0`, 2.6)).join("")}
<g transform="translate(-28,0)">${lit("M-52 200C-40 214 30 214 46 194L52 196C50 222 36 236 20 240H-34C-48 232 -54 218 -52 200Z")}${line("M-46 212C-20 222 20 222 46 208M-40 224H36", 2.4)}
${lit("M-34 196V182H-28V196ZM-2 200V120H4V200ZM26 198V172H31V198Z")}${lit("M-26 132C-14 126 16 126 28 132C34 146 34 162 28 176C14 168 -12 168 -26 176C-32 162 -32 146 -26 132Z")}${full("M-3 136H5V166H-3ZM-16 146H18V154H-16Z")}${lit("M-50 152C-44 148 -32 148 -26 152C-32 162 -32 172 -26 184C-34 180 -44 180 -52 184C-54 172 -54 162 -50 152Z")}${lit("M34 148C42 144 50 146 54 150C50 160 50 168 54 178C46 174 40 174 34 178C38 168 38 158 34 148Z")}${lit("M4 120L26 112L4 106Z")}</g>
<g transform="translate(66,214) scale(.55)">${lit("M-46 0C-30 12 30 12 42 -4C42 18 30 28 18 30H-26C-38 26 -46 14 -46 0Z")}${lit("M-3 0V-58H3V0Z")}${lit("M-24 -54C-10 -58 12 -58 26 -54C32 -40 32 -28 26 -16C10 -22 -10 -22 -24 -16C-30 -28 -30 -40 -24 -54Z")}${full("M-3 -50H5V-24H-3ZM-14 -41H16V-34H-14Z")}</g>
${lit("M-97 262C-70 254 -30 258 -8 276C10 296 40 304 97 296V382H-97Z")}${line("M20 340C46 346 70 340 92 334M-80 356H-40M-10 364H40M56 360H88", 2.6)}
<g transform="translate(66,300)">${lit("M-5 56C-2 20 -8 -10 2 -42L9 -40C2 -8 8 22 7 56Z")}${[-100, -62, -20, 24, 62, 98].map((a) => `<g transform="translate(5,-42) rotate(${a})"><path d="M0 0C-9 -16 -6 -32 2 -44C8 -32 9 -14 0 0Z" fill="${"$L"}" stroke="${ink}" stroke-width="2"/><path d="M1 -4V-36" stroke="${ink}" stroke-width="1.6"/></g>`).join("")}${line("M-3 20H7M-4 4H6M-5 36H7M-3 -14H5", 2)}</g>
${[
  [-58, 0],
  [-26, 6],
]
  .map(
    ([x, y], i) =>
      `<g transform="translate(${x},${302 + y})">${full("M-10 52C-12 30 -12 12 -8 0H8C12 12 12 30 10 52H3L1 28L-3 52ZM0 -24a10 10 0 1 0 .1 0Z")}${[-50, -25, 0, 25, 50].map((a) => `<path transform="translate(0,-18) rotate(${a})" d="M0 -6C-5 -14 -4 -22 0 -28C4 -22 5 -14 0 -6Z" fill="${ink}"/>`).join("")}${cut("M-7 10H7M-8 18H8", 2)}${i ? full("M8 2C18 -2 22 -14 24 -24L28 -22C28 -8 22 6 10 12Z") : full("M-9 4L-20 24L-16 27L-6 12ZM-22 -34H-18V54H-22Z")}</g>`,
  )
  .join("")}`;
// 2. a rider with a raised sword by a stream
const rider = ({ full, lit, cut, line }) => `${lit("M0 108a0 0 0 1 0 .1 0Z")}${rays(lit, 10, 196, 70, 26)}
${lit("M-97 300C-50 288 -10 292 30 288C60 286 80 292 97 288V382H-97Z")}${full("M-97 342C-60 328 -40 346 -10 336S50 344 97 330V352C60 364 30 350 0 358S-60 352 -97 362Z")}${cut("M-86 348C-66 340 -46 352 -26 346M4 344C24 340 44 350 64 344", 2.4)}
<g transform="translate(4,16)">
${lit("M-58 224C-70 236 -74 262 -66 284L-72 302H-62L-54 282L-50 256C-44 262 -36 264 -28 264L-34 282L-26 302H-16L-22 282L-14 264H22L34 280L30 302H40L44 278L34 258C42 250 46 238 46 226L58 196C64 202 72 206 80 204L84 192C76 182 68 168 58 160L52 150L48 162C36 170 28 184 22 202C4 210 -36 206 -58 224Z")}
${line("M58 176a1.5 1.5 0 1 0 .1 0M76 196L70 192M46 170C36 182 32 194 30 206M52 180L38 200M22 210C26 226 24 244 16 256M-40 222C-46 236 -42 250 -34 258M76 190L44 216", 2.6)}
${lit("M-58 226C-78 222 -86 244 -82 272C-76 262 -72 250 -62 246Z")}${line("M-62 232C-74 234 -78 248 -78 258", 2)}
${lit("M-22 214C-26 190 -22 168 -8 158H10C20 168 20 190 14 214C18 226 20 240 14 254H2L0 222Z")}${line("M-4 166V206M4 166V206M-16 190H12M-18 210H14M8 226L6 246", 2.4)}
${lit("M0 132a12 12 0 1 0 .1 0Z")}${lit("M-20 134C-10 118 12 118 22 134C10 130 -8 130 -20 134Z")}${lit("M4 122C6 110 16 108 20 112C16 116 14 122 12 126Z")}${line("M3 143h3M-10 148C-6 154 4 156 8 150", 2.2)}
${lit("M6 166C20 160 26 146 28 130L36 132C36 152 28 170 12 180Z")}${lit("M28 132L36 134L50 66L44 64Z")}${line("M22 136L42 140", 4)}${lit("M24 128H42V134H24Z")}</g>
${lit("M-82 176L-70 168V296H-76V200ZM-70 168H-32L-42 184L-32 200H-70Z")}${full("M-62 184L-52 176L-42 184L-52 192Z")}`;
// 3. a chain is broken, and birds fly
const free = ({ full, lit, cut, line }) => {
  const hand = (s) =>
    `<g transform="scale(${s},1)">${lit("M34 382C32 346 30 322 32 300H58C60 326 62 350 62 382Z")}${lit("M28 300C22 284 22 262 30 250C36 244 62 244 66 252C72 268 70 288 62 300Z")}${line("M40 250V270M50 249V270M59 251V268M30 274C40 268 48 274 46 286", 2.6)}${full("M26 306H66V324H26Z")}${cut("M30 311H62M30 319H62", 2.2)}</g>`;
  const bird = (x, y, k, r = 0) =>
    `<g transform="translate(${x},${y}) scale(${k}) rotate(${r})">${lit("M-26 4C-14 2 -8 -2 -2 -8C-10 -20 -14 -30 -12 -40C4 -32 12 -20 14 -8C22 -10 30 -8 34 -2L42 2L33 5C26 16 8 18 -6 12L-28 16Z")}${lit("M2 -10C8 -24 20 -34 32 -36C32 -22 26 -10 16 -4Z")}${line("M-4 -28L4 -14M0 -34L8 -18M26 -28L16 -12M28 -3a1 1 0 1 0 .1 0", 2.2)}</g>`;
  const link = (x, y, r) =>
    `<g transform="translate(${x},${y}) rotate(${r})"><path d="M-10 0C-10 -8 10 -8 10 0S-10 8 -10 0Z" fill="none" stroke="${"$L"}" stroke-width="5.5"/></g>`;
  return `${lit("M0 322a0 0 0 1 0 .1 0Z")}${rays(lit, 0, 236, 40, 24)}${lit("M0 206a30 30 0 1 0 .1 0Z")}${hand(1)}${hand(-1)}
${[
  [31, 334, 80],
  [29, 350, 70],
  [-30, 334, 96],
  [-27, 350, 110],
  [-20, 364, 130],
]
  .map(([x, y, r]) => link(x, y, r))
  .join("")
  .replaceAll("$L", "#fff")}
${bird(-44, 150, 1.05, -10)}${bird(36, 130, 1.2, -16)}${bird(64, 196, 0.72, -20)}${bird(-74, 206, 0.66, -12)}`;
};
const make = (paper, light, f) =>
  sheet(paper, light, f).replaceAll("$L", light).replaceAll('stroke="#fff"', `stroke="${light}"`);
export const sheets = [
  make("#e7a63a", "#fbe6b0", ships),
  make("#7fb37c", "#e8f2d2", rider),
  make("#e58f86", "#fde4d6", free),
];
export { defs };
