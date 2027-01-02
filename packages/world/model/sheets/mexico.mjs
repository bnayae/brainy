// Three paintings on amate, brown paper made of bark. Each sheet is 256 x 448.
export const W = 256;
export const H = 448;
const ink = "#2a1a16";
export const defs = `
<linearGradient id="bark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b98351"/><stop offset=".5" stop-color="#a26d3f"/><stop offset="1" stop-color="#875631"/></linearGradient>
<filter id="amate" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="3" seed="14" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" result="g"/><feTurbulence type="fractalNoise" baseFrequency=".012 .22" numOctaves="4" seed="3" result="f"/><feColorMatrix in="f" type="matrix" values="0 0 0 0 .25 0 0 0 0 .13 0 0 0 0 .06 1.7 0 0 0 -.62" result="h"/><feComposite in="h" in2="g" operator="in" result="e"/><feMerge><feMergeNode in="g"/><feMergeNode in="e"/></feMerge></filter>
<clipPath id="in"><path d="M17 24H239V430H17Z"/></clipPath><filter id="gouache" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="8" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2" xChannelSelector="R" yChannelSelector="G"/></filter>`;
const fill = (d, c = ink, w = 2) => `<path d="${d}" fill="${c}" stroke="${ink}" stroke-width="${w}"/>`;
const flat = (d, c) => `<path d="${d}" fill="${c}"/>`;
const line = (d, w = 2.2, c = ink) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const bright = ["#e8452f", "#f5b62c", "#1f9aa0", "#e2568c", "#f07b2a"];
/** A flower with so many petals. */
const flower = (x, y, r, c, n = 6) =>
  `${Array.from({ length: n }, (_, i) => `<ellipse cx="${x}" cy="${y - r * 0.62}" rx="${r * 0.34}" ry="${r * 0.44}" transform="rotate(${(i * 360) / n} ${x} ${y})" fill="${c}" stroke="${ink}" stroke-width="1.3"/>`).join("")}<circle cx="${x}" cy="${y}" r="${r * 0.3}" fill="#fdf0c4" stroke="${ink}" stroke-width="1.3"/>`;
const leaf = (x, y, a, s = 1, c = "#4e9a46") =>
  `<g transform="translate(${x},${y}) rotate(${a}) scale(${s})">${fill("M0 0C6 -10 18 -12 28 -4C18 4 8 6 0 0Z", c, 1.3)}${line("M2 0C10 -3 18 -4 25 -4", 1, "#d6eaa0")}</g>`;
/** Flowers and leaves all around. */
const wreath = `${[30, 80, 128, 176, 226]
  .flatMap((x, i) => [
    [x, 42, i],
    [x, 408, i + 2],
  ])
  .concat([
    [28, 92, 4],
    [228, 92, 1],
    [28, 358, 0],
    [228, 358, 3],
  ])
  .map(
    ([x, y, i]) =>
      `${leaf(x + 9, y + 2, 12)}${leaf(x - 9, y - 2, 192)}${flower(x, y, i % 2 ? 11 : 13, bright[i % 5], i % 2 ? 6 : 7)}`,
  )
  .join(
    "",
  )}${[130, 170, 210, 250, 290, 324].map((y, i) => `${leaf(26, y, i % 2 ? 60 : 250, 0.8)}${leaf(230, y, i % 2 ? 240 : 70, 0.8)}<circle cx="${i % 2 ? 24 : 32}" cy="${y + 12}" r="3" fill="${bright[i % 5]}"/><circle cx="${i % 2 ? 232 : 224}" cy="${y + 12}" r="3" fill="${bright[(i + 2) % 5]}"/>`).join("")}`;
const sheet = (
  inner,
) => `<path d="M0 18C80 26 176 26 256 18" fill="none" stroke="#6b5136" stroke-width="4"/><path d="M14 24C90 27 166 27 242 24C246 160 244 300 245 430C166 436 90 434 11 431C13 300 10 160 14 24Z" fill="url(#bark)" stroke="#5f3a1e" stroke-width="2.4" filter="url(#amate)"/>
<g filter="url(#gouache)" stroke-linecap="round" stroke-linejoin="round"><g clip-path="url(#in)">${wreath}</g>${inner}</g>${[46, 200].map((x) => `<path d="M${x} 8h10l2 30h-14Z" fill="#d8b47e" stroke="#5a3b20" stroke-width="1.5"/><path d="M${x + 5} 18v20" stroke="#5a3b20" stroke-width="1.5"/>`).join("")}`;
const waves = (y, a, b) => {
  let d = `M${a} ${y}`;
  for (let x = a; x < b - 8; x += 18) d += "q4.5 -7 9 0t9 0";
  return line(d, 2, "#e9f8f4");
};
const canoe = (x, y, s) =>
  `<g transform="translate(${x},${y}) scale(${s},1)">${fill("M-26 -6C-18 6 18 6 26 -6C22 10 12 14 0 14S-22 10 -26 -6Z", "#c4562c")}${fill("M-6 -2C-8 -14 6 -14 5 -2Z", "#fdf0c4")}${fill("M-5 -14C-5 -24 5 -24 5 -14C4 -10 -4 -10 -5 -14Z", "#a86a42")}${fill("M-7 -18C-6 -28 6 -28 7 -18L4 -20H-4Z")}${line("M4 -8L16 -20M16 -20L22 10", 2.4)}</g>`;
// 1. an eagle on a cactus, on an island in the lake
const island = `${fill("M46 66H210V376H46Z", "#f8d98b")}${flat("M47 236H209V375H47Z", "#1f8f9c")}${[250, 266, 340, 356].map((y) => waves(y, 52, 206)).join("")}
${fill("M186 84a16 16 0 1 0 .1 0Z", "#e8452f")}${fill("M64 322C72 282 184 282 192 322C172 338 84 338 64 322Z", "#7a9a3c")}${fill("M98 308C100 292 116 286 128 288C142 284 158 294 158 308C140 316 116 316 98 308Z", "#a8887a")}
${fill("M118 300C108 250 112 216 128 214S148 250 138 300Z", "#3f8f4a")}${fill("M114 262C92 262 84 236 92 214C102 210 108 220 106 232C106 242 112 246 116 246ZM142 256C162 258 172 236 166 212C156 206 150 216 151 228C151 238 146 242 140 242Z", "#4fa058")}
${line("M128 222V294M120 236V290M136 236V290M98 220C98 236 102 248 112 254M160 218C160 234 156 244 146 250", 1.3, "#d6eaa0")}${[
  [92, 210],
  [104, 212],
  [158, 206],
  [168, 210],
  [116, 214],
  [141, 216],
]
  .map(
    ([x, y]) =>
      `<ellipse cx="${x}" cy="${y}" rx="5" ry="7" fill="#e2568c" stroke="${ink}" stroke-width="1.4"/>`,
  )
  .join("")}
${fill("M120 208C100 204 84 184 72 158C66 142 60 120 58 98C66 108 72 112 78 114C76 106 76 98 78 92C84 102 90 108 96 112C96 106 98 100 100 98C106 114 114 128 124 138C124 122 132 112 146 112C158 112 166 118 168 128C174 130 178 134 178 142C174 138 168 138 162 140C156 148 154 156 158 164C170 160 180 152 188 142C188 150 188 154 186 158C192 156 196 152 200 148C198 176 176 200 148 208Z", "#8a5230")}
${line("M70 126C80 150 92 168 106 180M84 122C94 144 104 158 116 168M100 118C106 134 114 146 124 154M156 184C172 178 184 170 192 162M150 196C164 192 174 186 182 178M128 160L134 166M138 156L144 162M130 176L136 182M140 172L146 178", 2, "#e9bd7a")}${fill("M164 120C174 122 182 130 180 144C176 138 170 137 162 139Z", "#f5b62c", 1.8)}${line("M152 124h.5", 5, "#fdf0c4")}${line("M152 124h.5", 2.4)}${line("M146 118L158 121", 2)}${line("M126 206L122 216M122 216l-5 3M122 216l4 4M142 206L146 216M146 216l-4 4M146 216l6 2", 3.4, "#f5b62c")}
${canoe(78, 352, 0.8)}${canoe(178, 362, -0.8)}`;
// 2. one town, two times
const both = `${fill("M46 66H210V376H46Z", "#9fd4d6")}${flat("M129 67H209V250H129Z", "#f3b98a")}${flat("M47 292H209V375H47Z", "#1f8f9c")}${[314, 332, 350, 366].map((y) => waves(y, 52, 206)).join("")}
${fill("M46 250H128V300H46Z", "#c98f5a")}${fill("M128 250H210V300H128Z", "#d9b98a")}
${[
  [50, 78, 232],
  [56, 66, 212],
  [62, 54, 192],
  [68, 42, 172],
]
  .map(([x, w, y]) => fill(`M${x} ${y}h${w}v20h${-w}Z`, "#e0793f"))
  .join(
    "",
  )}${fill("M82 252L86 172H94L98 252Z", "#f8d98b")}${[182, 192, 202, 212, 222, 232, 242].map((y) => line(`M85 ${y}H95`, 1.6)).join("")}${fill("M70 144H88V172H70Z", "#e8452f")}${fill("M92 144H110V172H92Z", "#1f9aa0")}${fill("M68 130H90V144H68ZM90 130H112V144H90Z", "#fdf0c4")}${fill("M75 156H83V172H75ZM97 156H105V172H97Z")}
${fill("M138 170H200V252H138Z", "#fdf0c4")}${fill("M134 158H204V172H134Z", "#e2568c")}${fill("M140 120H160V158H140ZM180 120H200V158H180Z", "#fdf0c4")}${fill("M138 120C140 102 160 102 162 120ZM178 120C180 102 200 102 202 120Z", "#e8452f")}${line("M150 104V92M145 97H155M190 104V92M185 97H195", 2.4)}${fill("M145 148V136C145 128 155 128 155 136V148ZM185 148V136C185 128 195 128 195 136V148Z")}${fill("M150 132C146 138 146 142 144 145H156C154 142 154 138 150 132ZM190 132C186 138 186 142 184 145H196C194 142 194 138 190 132Z", "#f5b62c", 1.4)}${fill("M158 252V214C158 196 180 196 180 214V252Z", "#8a5230")}${fill("M161 184a8 8 0 1 0 16 0a8 8 0 1 0 -16 0Z", "#1f9aa0")}
${line("M128 66V300", 3)}${fill("M46 288C90 280 166 280 210 288V300C166 292 90 292 46 300Z", "#7a9a3c")}${canoe(82, 336, 0.9)}
<g transform="translate(176,346)">${fill("M-24 -4H24C20 10 12 14 0 14S-20 10 -24 -4Z", "#8a5230")}${line("M0 -4V-40", 3)}${fill("M0 -38C16 -32 18 -18 14 -8H0Z", "#fdf0c4")}</g>`;
// 3. the bell that called everybody
const bell = `${fill("M46 66H210V376H46Z", "#2b4a86")}${[
  [66, 90],
  [92, 80],
  [170, 84],
  [194, 104],
  [62, 124],
]
  .map(([x, y]) => line(`M${x - 4} ${y}h8M${x} ${y - 4}v8`, 2, "#fdf0c4"))
  .join("")}
${flat("M47 250C90 238 170 238 209 250V375H47Z", "#c98f5a")}${Array.from({ length: 11 }, (_, i) => {
  const a = Math.PI * (1 + (i + 0.5) / 11);
  const p = (r, d) => `${(128 + r * Math.cos(a + d)).toFixed(1)} ${(168 + r * Math.sin(a + d)).toFixed(1)}`;
  return flat(`M${p(62, -0.05)}L${p(i % 2 ? 78 : 90, 0)}L${p(62, 0.05)}Z`, "#f5b62c");
}).join("")}
${fill("M76 142H92V322H76ZM164 142H180V322H164Z", "#fdf0c4")}${fill("M70 142C70 92 186 92 186 142H164C164 118 92 118 92 142Z", "#e8452f")}${line("M128 104V86M121 92H135", 3)}${fill("M88 138H168V146H88Z", "#8a5230")}
${fill("M128 146C104 150 110 196 96 216H160C146 196 152 150 128 146Z", "#f0a92c")}${fill("M92 214H164V226H92Z", "#f5c65a")}${fill("M120 226a8 8 0 0 0 16 0Z", "#8a5230")}${line("M108 200H148M113 184H143", 2)}${flower(128, 172, 9, "#e8452f")}
${line("M128 234C124 262 132 280 128 306", 3.4, "#fdf0c4")}
${fill("M70 322H186V338H70Z", "#e0793f")}${[
  [64, 372, "#e2568c"],
  [92, 366, "#f5b62c"],
  [128, 362, "#1f9aa0"],
  [164, 366, "#e8452f"],
  [192, 372, "#4e9a46"],
]
  .map(
    ([x, y, c], i) =>
      `${fill(`M${x - 15} ${y}C${x - 16} ${y - 26} ${x - 8} ${y - 30} ${x} ${y - 30}S${x + 16} ${y - 26} ${x + 15} ${y}Z`, c)}${fill(`M${x - 7} ${y - 36}a7 8 0 1 0 14 0a7 8 0 1 0 -14 0Z`, "#a86a42")}${i % 2 ? fill(`M${x - 17} ${y - 38}C${x - 8} ${y - 44} ${x + 8} ${y - 44} ${x + 17} ${y - 38}C${x + 8} ${y - 34} ${x - 8} ${y - 34} ${x - 17} ${y - 38}ZM${x - 7} ${y - 42}C${x - 6} ${y - 54} ${x + 6} ${y - 54} ${x + 7} ${y - 42}Z`, "#f8d98b", 1.6) : fill(`M${x - 8} ${y - 36}C${x - 9} ${y - 50} ${x + 9} ${y - 50} ${x + 8} ${y - 36}C${x + 4} ${y - 42} ${x - 4} ${y - 42} ${x - 8} ${y - 36}Z`)}`,
  )
  .join("")}`;
export const sheets = [island, both, bell].map(sheet);
