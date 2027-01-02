// Three pictures in blue on white tiles, as in old Dutch kitchens. Each sheet is 256 x 448: two tiles wide, and three and a half high.
export const W = 256;
export const H = 448;
const deep = "#1f3f86";
const blue = "#3f67b0";
const pale = "#9db6de";
const faint = "#cfdcf0";
export const defs = `
<linearGradient id="glaze" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdfdfb"/><stop offset=".6" stop-color="#f1f3f2"/><stop offset="1" stop-color="#e2e8ec"/></linearGradient>
<filter id="brush" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="g"/><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="3" seed="18" result="w"/><feColorMatrix in="w" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.5 0 0 0 1.72" result="m"/><feComposite in="g" in2="m" operator="in"/></filter>
<filter id="chip" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G"/></filter>`;
const fill = (d, c = deep) => `<path d="${d}" fill="${c}"/>`;
const line = (d, w = 2.4, c = deep) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const [L, T, S] = [14, 14, 114];
/** The corner of a tile: a small spider, as the painters called it. */
const corner = (x, y, a) =>
  `<g transform="translate(${x},${y}) rotate(${a})">${line("M4 18C6 10 10 6 18 4M5 11C9 13 12 12 13 8M11 5C13 9 12 13 8 14", 1.8, blue)}${fill("M3 3h5v5h-5Z", blue)}</g>`;
const rows = [0, 1, 2, 3];
const tiles = rows
  .flatMap((r) =>
    [0, 1].map((c) => {
      const high = r === 3 ? 72 : S - 2;
      return `<rect x="${L + c * S}" y="${T + r * S}" width="${S - 2}" height="${high}" rx="2.5" fill="url(#glaze)" stroke="#b9bdbb" stroke-width="1"/>`;
    }),
  )
  .join("");
const sheet = (
  inner,
) => `<rect x="8" y="8" width="240" height="432" rx="5" fill="#8d8377" stroke="#5d554c" stroke-width="2"/><g filter="url(#chip)">${tiles}</g>
<g filter="url(#brush)" stroke-linecap="round" stroke-linejoin="round">${inner}<path d="M24 24H232V424H24ZM30 30H226V418H30Z" fill="none" stroke="${deep}" stroke-width="2"/>${corner(32, 32, 0)}${corner(224, 32, 90)}${corner(224, 416, 180)}${corner(32, 416, 270)}</g>
<path d="M${L + S - 1} ${T}V434M${[1, 2, 3].map((r) => `M${L} ${T + r * S - 1}H242`).join("")}" stroke="#8d8377" stroke-width="2.4" fill="none"/>
<path d="M18 18H124V60C80 60 40 90 18 120ZM132 132H238V160C190 170 150 200 132 226Z" fill="#fff" opacity=".22"/>`;
/** Somebody in a cloak and a wide collar, who lifts a hand. */
const man = (x, y, s, up = true) => `<g transform="translate(${x},${y}) scale(${s},${Math.abs(s)})">
${fill("M-16 2C-22 24 -24 56 -24 84H24C24 56 22 24 16 2C8 -4 -8 -4 -16 2Z", blue)}${line("M-12 20C-14 44 -14 60 -16 82M12 20C14 44 14 60 15 82M0 8V80", 1.6)}
${fill("M-15 3C-8 14 8 14 15 3L10 -5H-10Z", "#fbfbf8")}${line("M-15 3C-8 14 8 14 15 3L10 -5H-10Z", 1.6)}
${fill("M-8 -22C-9 -10 -5 -3 0 -3S9 -10 8 -22Z", faint)}${line("M-8 -22C-9 -10 -5 -3 0 -3S9 -10 8 -22M-4 -15h.5M4 -15h.5M-3 -9Q0 -7 3 -9", 1.6)}
${fill("M-24 -23C-10 -17 10 -17 24 -23C18 -28 12 -28 11 -28L9 -45H-9L-11 -28C-12 -28 -18 -28 -24 -23Z")}${line("M-10 -30H10", 2, pale)}
${up ? `${fill("M14 8C24 4 28 -8 28 -24L35 -24C36 -4 32 16 18 28Z", blue)}${line("M28 -24C28 -4 22 6 14 10M35 -24C36 -4 32 14 20 26", 1.8)}${fill("M27 -25C26 -33 28 -40 30 -40S32 -36 32 -36S33 -42 35 -40S37 -30 35 -25Z", faint)}${line("M27 -25C26 -33 28 -40 30 -40S32 -36 32 -36S33 -42 35 -40S37 -30 35 -25Z", 1.5)}` : ""}</g>`;
// 1. the peace of Münster
const peace = `${fill("M36 62H220V300H36Z", faint)}${[62, 128, 194].map((x) => `${fill(`M${x - 17} 196V112C${x - 17} 92 ${x + 17} 92 ${x + 17} 112V196Z`, "#fbfbf8")}${line(`M${x - 17} 196V112C${x - 17} 92 ${x + 17} 92 ${x + 17} 112V196ZM${x} 97V196M${x - 17} 126H${x + 17}M${x - 17} 150H${x + 17}M${x - 17} 174H${x + 17}`, 1.8, blue)}`).join("")}
${line("M128 62V80M96 84C96 96 160 96 160 84M96 84V76M160 84V76M112 92V82M144 92V82", 2.4)}${[96, 112, 144, 160].map((x, i) => fill(`M${x} ${i % 3 ? 82 : 76}c-4 -5 -1 -8 0 -11c1 3 4 6 0 11Z`, blue)).join("")}
${man(62, 234, 0.86)}${man(104, 226, 0.84)}${man(152, 226, -0.84)}${man(196, 234, -0.86)}
${fill("M36 292C90 282 166 282 220 292V330H36Z", blue)}${fill("M36 292C90 282 166 282 220 292L214 300C166 292 90 292 42 300Z", pale)}${line("M36 292C90 282 166 282 220 292M58 300V330M92 296V330M128 295V330M164 296V330M198 300V330", 2)}
${fill("M100 276L152 274L158 288L98 290Z", "#fbfbf8")}${line("M100 276L152 274L158 288L98 290ZM108 280H148M107 285H146", 1.6)}${fill("M68 270H88V286H68ZM170 270H190V286H170Z", deep)}${line("M68 276H88M170 276H190", 1.4, faint)}
${fill("M36 330H220V402H36Z", "#fbfbf8")}${Array.from({ length: 4 }, (_, r) => Array.from({ length: 6 }, (_, c) => ((r + c) % 2 ? fill(`M${36 + c * 30.7} ${330 + r * 18}h30.7v18h-30.7Z`, pale) : "")).join("")).join("")}${line("M36 330H220", 2)}`;
// 2. an open chain, and the sun
const link = (x, y, a) =>
  `<g transform="translate(${x},${y}) rotate(${a})">${line("M-20 -10C-32 -10 -32 10 -20 10H20C32 10 32 -10 20 -10Z", 9)}${line("M-20 -10C-32 -10 -32 10 -20 10H20C32 10 32 -10 20 -10Z", 4.6, pale)}</g>`;
const open = (x, y, a, s) =>
  `<g transform="translate(${x},${y}) rotate(${a}) scale(${s},1)">${line("M12 -14C-4 -12 -14 -11 -20 -10C-32 -10 -32 10 -20 10H10", 9)}${line("M12 -14C-4 -12 -14 -11 -20 -10C-32 -10 -32 10 -20 10H10", 4.6, pale)}</g>`;
const free = `${Array.from({ length: 13 }, (_, i) => {
  const a = Math.PI * (1 + (i + 0.5) / 13);
  const p = (r, d) =>
    `${(128 + r * Math.cos(a + d)).toFixed(1)} ${(246 + r * 1.25 * Math.sin(a + d)).toFixed(1)}`;
  return fill(`M${p(54, -0.07)}L${p(i % 2 ? 76 : 90, 0)}L${p(54, 0.07)}Z`, i % 2 ? pale : blue);
}).join("")}
${fill("M80 246C80 186 176 186 176 246Z", faint)}${line("M80 246C80 186 176 186 176 246", 3)}${line("M92 242C92 202 164 202 164 242", 1.6, blue)}
${fill("M36 246H220V402H36Z", faint)}${line("M36 246H220", 2.6)}${[262, 276].map((y) => line(`M40 ${y}q10 -7 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t16 0`, 2, blue)).join("")}
${fill("M36 300C80 284 176 284 220 300V402H36Z", "#fbfbf8")}${line("M36 300C80 284 176 284 220 300", 2.4)}
${link(56, 346, 18)}${link(92, 356, -8)}${open(128, 346, -28, 1)}${open(160, 360, 24, -1)}${link(196, 348, -14)}`;
// 3. the long dam: the sea on one side, a lake on the other
const gull = (x, y, s) =>
  line(
    `M${x - 12 * s} ${y - 4 * s}Q${x - 5 * s} ${y - 8 * s} ${x} ${y}Q${x + 5 * s} ${y - 8 * s} ${x + 12 * s} ${y - 4 * s}`,
    2.2,
  );
const dam = `${fill("M36 92C54 74 78 80 86 92C104 84 120 94 118 106H36ZM150 76C164 60 190 64 196 78C212 74 222 84 220 94H146C142 86 144 80 150 76Z", faint)}${line("M36 92C54 74 78 80 86 92C104 84 120 94 118 106M150 76C164 60 190 64 196 78C212 74 220 82 220 90", 1.8, pale)}
${gull(84, 134, 1)}${gull(112, 122, 0.7)}${gull(66, 152, 0.7)}
${fill("M36 176H220V402H36Z", faint)}${line("M36 176H220", 2)}
${fill("M122 176H134L196 402H88Z", "#fbfbf8")}${fill("M134 176L196 402H176L130 176Z", pale)}${fill("M122 176L88 402H104L126 176Z", blue)}${line("M122 176L88 402M134 176L196 402M126 176L104 402M130 176L176 402", 2.2)}${line("M128 190V198M130 214V226M133 244V260M136 282V302M139 328V352M142 376V398", 2.6, blue)}
${[
  [200, 34, 120, 1],
  [226, 34, 116, 1.3],
  [256, 34, 110, 1.6],
  [292, 34, 104, 2],
  [332, 34, 98, 2.4],
  [374, 34, 92, 2.7],
]
  .map(([y, a, b, k]) => {
    let d = `M${a + 4} ${y}`;
    for (let x = a + 4; x < b - 8 * k; x += 16 * k)
      d += `c${4 * k} ${-9 * k} ${10 * k} ${-10 * k} ${13 * k} ${-3 * k}c${-3 * k} ${-2 * k} ${-6 * k} 0 ${-5 * k} ${3 * k}c${3 * k} 0 ${5 * k} 0 ${8 * k} 0`;
    return line(d, 1.4 + k * 0.5, deep);
  })
  .join("")}
${[
  [206, 150, 216],
  [236, 164, 214],
  [316, 184, 216],
  [350, 196, 218],
  [384, 202, 218],
]
  .map(([y, a, b]) => line(`M${a} ${y}H${b}`, 1.8, blue))
  .join("")}
<g transform="translate(190,282)">${fill("M-22 4H24C20 16 12 20 2 20H-10C-18 18 -22 12 -22 4Z")}${line("M0 4V-62", 3)}${fill("M3 -60C20 -44 26 -22 26 -2H3Z", "#fbfbf8")}${fill("M-3 -52C-12 -36 -18 -16 -20 -2H-3Z", "#fbfbf8")}${line("M3 -60C20 -44 26 -22 26 -2H3ZM-3 -52C-12 -36 -18 -16 -20 -2H-3ZM8 -30L22 -28", 1.8)}${line("M-20 26H24M-12 32H16", 1.8, blue)}${fill("M0 -62L-12 -58L0 -54Z", blue)}</g>`;
export const sheets = [peace, free, dam].map(sheet);
