// Three woven pictures, as they hang on walls in Norway: wool, in small steps. Each sheet is 256 x 448.
export const W = 256;
export const H = 448;
const night = "#22304a";
const red = "#b23a2c";
const gold = "#dba53f";
const cream = "#f3e4c3";
const green = "#4d7a5c";
const blue = "#3f7697";
const brown = "#7a4a2c";
const skin = "#e6b98f";
export const defs = `
<pattern id="thread" width="4" height="6" patternUnits="userSpaceOnUse"><path d="M0 1.5H4M0 4.5H4" stroke="#000" stroke-width="1" opacity=".16"/><path d="M1 0V3M3 3V6" stroke="#fff" stroke-width="1" opacity=".16"/></pattern>
<filter id="wool" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".02 .5" numOctaves="3" seed="9" result="a"/><feColorMatrix in="a" type="matrix" values="0 0 0 0 .1 0 0 0 0 .05 0 0 0 0 .03 1.4 0 0 0 -.58" result="b"/><feTurbulence type="fractalNoise" baseFrequency=".03 .6" numOctaves="2" seed="19" result="c"/><feColorMatrix in="c" type="matrix" values="0 0 0 0 1 0 0 0 0 .95 0 0 0 0 .82 1.3 0 0 0 -.58" result="d"/><feComposite in="b" in2="SourceAlpha" operator="in" result="e"/><feComposite in="d" in2="SourceAlpha" operator="in" result="f"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="e"/><feMergeNode in="f"/></feMerge></filter>
<filter id="steps" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="turbulence" baseFrequency=".001 .17" numOctaves="1" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="A"/></filter>`;
const shape = (d, c, w = 2.6) => `<path d="${d}" fill="${c}" stroke="${night}" stroke-width="${w}"/>`;
const line = (d, c = night, w = 2.6) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const star = (x, y, c) =>
  `<g transform="translate(${x},${y})">${[0, 90, 180, 270].map((r) => `<path transform="rotate(${r})" d="M0 0L-5 -5V-13L0 -8L5 -13V-5Z" fill="${c}"/>`).join("")}</g>`;
const border = (y, a, b) =>
  `<rect x="20" y="${y}" width="216" height="34" fill="${a}"/>${Array.from({ length: 7 }, (_, i) => star(38 + i * 30, y + 17, b)).join("")}<path d="M20 ${y}H236M20 ${y + 34}H236" stroke="${cream}" stroke-width="3" stroke-dasharray="6 5"/>`;
const fringe = Array.from(
  { length: 37 },
  (_, i) =>
    `<path d="M${22 + i * 5.9} 412q${i % 2 ? 3 : -3} 12 0 ${22 + ((i * 7) % 6)}" stroke="${i % 3 ? cream : "#d9c08e"}" stroke-width="3.4" fill="none"/>`,
).join("");
const sheet = (
  ground,
  a,
  b,
  inner,
) => `${fringe}<g filter="url(#wool)"><path d="M18 14C90 11 170 12 238 14C240 150 239 280 238 414C170 416 90 415 18 414C16 280 17 150 18 14Z" fill="${ground}"/>
<g filter="url(#steps)" stroke-linecap="round" stroke-linejoin="round">${border(24, a, b)}${border(370, a, b)}${inner}</g></g>
<path d="M18 14H238V414H18Z" fill="url(#thread)"/>`;
const waves = (y, n, c) =>
  Array.from({ length: n }, (_, k) =>
    line(`M22 ${y + k * 12}q9 -9 18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0`, c, 3),
  ).join("");
// 1. a ship of the Vikings
const ship = `<path d="M20 60H236V300H20Z" fill="#e7b765"/><path d="M128 84a30 30 0 1 0 .1 0Z" fill="${red}"/>${Array.from(
  { length: 12 },
  (_, i) => {
    const a = (i * Math.PI) / 6;
    return line(
      `M${128 + 38 * Math.cos(a)} ${114 + 38 * Math.sin(a)}L${128 + 50 * Math.cos(a)} ${114 + 50 * Math.sin(a)}`,
      red,
      4,
    );
  },
).join("")}
${shape("M20 284L52 196L72 226L96 168L118 236L128 284Z", "#6d8790")}${shape("M236 284L214 188L192 224L170 176L146 284Z", "#58737f")}${shape("M96 168L88 188L96 196L104 190Z", cream, 2)}${shape("M214 188L208 206L214 212L219 204Z", cream, 2)}
<path d="M20 276H236V372H20Z" fill="${blue}"/>${waves(290, 7, "#a9ccd2")}
<g transform="translate(128,0)">${line("M0 312V174", night, 7)}${shape("M-54 184C-22 176 22 176 54 184C60 210 60 234 54 258C22 250 -22 250 -54 258C-60 234 -60 210 -54 184Z", cream)}${[-42, -14, 14].map((x) => `<path d="M${x} 181V253H${x + 14}V180Z" fill="${red}"/>`).join("")}${line("M-54 184C-22 176 22 176 54 184C60 210 60 234 54 258C22 250 -22 250 -54 258C-60 234 -60 210 -54 184Z")}
${shape("M-76 280C-84 250 -102 246 -100 228C-98 214 -80 216 -80 230C-80 238 -90 238 -90 230C-76 236 -66 262 -58 288H58C66 262 76 236 90 230C90 238 80 238 80 230C80 216 98 214 100 228C102 246 84 250 76 280C72 316 52 334 30 338H-30C-52 334 -72 316 -76 280Z", brown)}
${line("M-68 304C-40 314 40 314 68 304M-58 320C-34 328 34 328 58 320", gold, 2.6)}${[-44, -22, 0, 22, 44].map((x, i) => `<circle cx="${x}" cy="290" r="10.5" fill="${[green, gold, red, gold, green][i]}" stroke="${night}" stroke-width="2.6"/><circle cx="${x}" cy="290" r="3.2" fill="${cream}"/>`).join("")}</g>
${waves(346, 2, cream)}`;
// 2. the children walk with flags
const flag = (x, y, k = 1) =>
  `<g transform="translate(${x},${y}) scale(${k})">${line("M0 0V58", brown, 3.4)}${shape("M0 0H40V28H0Z", "#c0322b", 2.4)}<path d="M11 1V27M1 14H39" stroke="${cream}" stroke-width="9"/><path d="M11 1V27M1 14H39" stroke="#25406e" stroke-width="4.4"/></g>`;
const child = (x, c, hair, skirt) =>
  `<g transform="translate(${x},352)">${line("M-5 0V-22M6 0V-22", night, 6)}${shape(skirt ? "M-17 -20L-9 -56H9L17 -20Z" : "M-11 -18L-10 -56H10L11 -18Z", c)}${line(skirt ? "M-14 -28H14" : "M0 -52V-20", gold, 2.6)}${line("M9 -50L19 -66", cream, 6)}${line("M-9 -50L-17 -34", cream, 6)}${shape("M0 -84a13 13 0 1 0 .1 0Z", skin)}${shape("M-13 -70C-15 -90 15 -90 13 -70C8 -78 -8 -78 -13 -70Z", hair, 2)}<circle cx="-4" cy="-69" r="1.5" fill="${night}"/><circle cx="4" cy="-69" r="1.5" fill="${night}"/>${line("M-4 -64Q0 -61 4 -64", night, 1.6)}</g>`;
const day = `<path d="M20 60H236V372H20Z" fill="#bcd6d3"/>${shape("M128 92L196 128H60Z", gold)}${shape("M52 128H204V214H52Z", cream)}${[72, 100, 128, 156, 184].map((x) => `${shape(`M${x - 5} 134H${x + 5}V206H${x - 5}Z`, "#e9d3a0", 2)}`).join("")}${[86, 114, 142, 170].map((x) => shape(`M${x - 6} 152H${x + 6}V176H${x - 6}Z`, blue, 2)).join("")}${shape("M44 206H212V220H44Z", gold)}
<path d="M20 220H236V372H20Z" fill="${green}"/>${shape("M84 220H172L210 372H46Z", "#d9bf8a")}${[
  [34, 244],
  [222, 250],
  [30, 300],
  [226, 306],
]
  .map(([x, y]) => `${shape(`M${x} ${y - 34}L${x + 13} ${y}H${x - 13}Z`, "#2f5b49", 2.2)}`)
  .join("")}
${[
  [58, 226],
  [104, 214],
  [152, 214],
  [198, 226],
]
  .map(([x, y]) => flag(x - 2, y, 1))
  .join("")}
${child(40, red, "#d9a441", true)}${child(86, night, "#7a4a2c", false)}${child(132, green, "#c98b3a", true)}${child(180, blue, "#3a2a22", false)}`;
// 3. a paper clip on a coat
const clip = `<path d="M20 60H236V372H20Z" fill="${night}"/>${[
  [44, 90],
  [84, 76],
  [206, 84],
  [176, 108],
  [222, 132],
  [34, 140],
]
  .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${cream}"/>`)
  .join("")}
${shape("M128 76a31 34 0 1 0 .1 0Z", skin)}${shape("M96 112C90 66 166 66 160 112C152 92 104 92 96 112Z", brown)}<circle cx="117" cy="113" r="2.8" fill="${night}"/><circle cx="139" cy="113" r="2.8" fill="${night}"/>${line("M110 104h12M134 104h12", brown, 3)}${line("M118 129Q128 134 138 129")}${line("M108 114a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M130 114a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M126 113h4", night, 2)}
${shape("M28 372C26 232 54 168 104 150L128 172L152 150C202 168 230 232 228 372Z", "#5c6f8d")}${shape("M104 150L128 204L152 150L140 142H116Z", cream)}${shape("M123 166H133L137 204L128 216L119 204Z", red)}${shape("M104 150L84 190L100 200L92 212L128 262L164 212L156 200L172 190L152 150L128 214Z", "#465875")}${line("M128 262V372M60 300C62 326 64 350 62 372M196 300C194 326 192 350 194 372")}<circle cx="128" cy="294" r="5" fill="${gold}"/><circle cx="128" cy="330" r="5" fill="${gold}"/>
<g transform="translate(172,250) rotate(18)">${line("M-10 24V-20A13 13 0 0 1 16 -20V26A9.5 9.5 0 0 1 -3 26V-12A6 6 0 0 1 9 -12V18", night, 10)}${line("M-10 24V-20A13 13 0 0 1 16 -20V26A9.5 9.5 0 0 1 -3 26V-12A6 6 0 0 1 9 -12V18", "#f2d27a", 5.4)}</g>${Array.from(
  { length: 10 },
  (_, i) => {
    const a = (i * Math.PI) / 5;
    return line(
      `M${174 + 42 * Math.cos(a)} ${250 + 42 * Math.sin(a)}L${174 + 51 * Math.cos(a)} ${250 + 51 * Math.sin(a)}`,
      gold,
      3.4,
    );
  },
).join("")}`;
export const sheets = [
  sheet("#e7b765", night, gold, ship),
  sheet("#bcd6d3", red, cream, day),
  sheet(night, green, gold, clip),
];
