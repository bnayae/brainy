import { amps, type Board, type Leaf, rest, run } from "../../../games/electric-street/src/logic/lesson";
import {
  type At,
  along,
  bodyOf,
  type Flow,
  lay,
  type Spot,
  type Wall,
} from "../../../games/electric-street/src/view/wall";

const INK = "#14101f";
const CYAN = "#3fd6f2",
  PINK = "#ff4f93",
  GOLD = "#ffb52e",
  GREEN = "#62e84f",
  VIOLET = "#b79bff",
  ICE = "#dfe9ff",
  RED = "#ff5a3c";
const BAR: Record<string, string> = {
  נחושת: "#d9714f",
  ברזל: "#8b929d",
  אלומיניום: "#c3c9d3",
  כסף: "#dfe3ea",
  זהב: "#f0c02c",
  גרפיט: "#4b4b55",
  פליז: "#d8b04a",
  עץ: "#a4703f",
  זכוכית: "#a9dcd8",
  גומי: "#3a3a42",
  פלסטיק: "#5f86d9",
  קרמיקה: "#efe6d6",
  נייר: "#f4efe0",
};
const DARKTEXT = new Set(["אלומיניום", "כסף", "זהב", "פליז", "זכוכית", "קרמיקה", "נייר"]);
const f = (n: number) => +n.toFixed(3);
const d = (p: readonly At[]) => p.map((q, i) => `${i ? "L" : "M"}${f(q[0])} ${f(q[1])}`).join("");
const tube = (path: string, colour: string, on: number, wide = 0.1) =>
  (on > 0
    ? `<path d="${path}" stroke="${colour}" stroke-width="${wide * 4.6}" opacity="${f(0.13 * on)}"/><path d="${path}" stroke="${colour}" stroke-width="${wide * 2.7}" opacity="${f(0.2 * on)}"/>`
    : "") +
  `<path d="${path}" stroke="${INK}" stroke-width="${f(wide * 1.75)}"/><path d="${path}" stroke="${colour}" stroke-width="${wide}"/><path d="${path}" stroke="#fff" stroke-width="${f(wide * 0.34)}" opacity="${f(0.35 + 0.55 * Math.min(1, on))}"/>`;
/** Many stretches as one: first everything dark round them, then the light, so that no joint is seen. */
const tubes = (all: { path: string; colour: string; on: number }[], wide = 0.1) => {
  const each = (of: (l: (typeof all)[number]) => string) => all.map(of).join("");
  return (
    `<g filter="url(#glow)">${each((l) => (l.on > 0.5 ? `<path d="${l.path}" stroke="${l.colour}" stroke-width="${wide * 2.6}" opacity=".75"/>` : ""))}</g>` +
    each((l) => `<path d="${l.path}" stroke="${INK}" stroke-width="${f(wide * 1.75)}"/>`) +
    each((l) => `<path d="${l.path}" stroke="${l.colour}" stroke-width="${wide}"/>`) +
    each(
      (l) =>
        `<path d="${l.path}" stroke="#fff" stroke-width="${f(wide * 0.34)}" opacity="${l.on > 0.5 ? 0.85 : 0.35}"/>`,
    )
  );
};
const word = (x: number, y: number, s: string, size = 0.42, colour = "#fff") =>
  `<text x="${f(x)}" y="${f(y)}" font-size="${size}" fill="${colour}" stroke="${INK}" stroke-width="${f(size * 0.2)}" paint-order="stroke" text-anchor="middle" dominant-baseline="central" direction="${/[א-ת]/.test(s) ? "rtl" : "ltr"}">${s}</text>`;

/** The real thing, sprayed on the wall behind its sign. */
const paint = (body: string, light = 0) =>
  `<g filter="url(#spray)" opacity="${f(0.72 + 0.28 * Math.min(1, light))}">${body}</g>`;
function bulb(light: number, burnt: boolean, id: string) {
  const glass = "M-.3 .62C-.34 .4 -.7 .2 -.7 -.14A.7 .7 0 0 1 .7 -.14C.7 .2 .34 .4 .3 .62Z";
  const warm = light > 0.02;
  return (
    (warm
      ? `<circle r="${f(1.05 + 0.55 * light)}" cy="-.1" fill="url(#halo)" opacity="${f(Math.min(1, 0.25 + 0.75 * light))}"/>`
      : "") +
    paint(
      `<path d="${glass}" fill="${burnt ? "#3a3340" : warm ? "#ffd98a" : "#cfd6e6"}" fill-opacity="${burnt ? 0.75 : warm ? f(0.4 + 0.6 * light) : 0.16}" stroke="${INK}" stroke-width=".11"/><path d="${glass}" stroke="${warm ? "#fff0c8" : "#e9edf8"}" stroke-width=".05" opacity="${warm ? 1 : 0.75}"/><path d="M-.28 .64h.56v.3q0 .12 -.14 .12h-.28q-.14 0 -.14 -.12z" fill="#b98235" stroke="${INK}" stroke-width=".07"/><path d="M-.28 .76h.56M-.27 .88h.54" stroke="${INK}" stroke-width=".05"/><path d="M-.44 -.34a.42 .42 0 0 1 .22 -.24" stroke="#fff" stroke-width=".07" opacity=".8"/>`,
      light,
    ) +
    (id ? "" : "")
  );
}
const battery = (volts: number) => {
  const h = volts > 6 ? 0.5 : volts > 3 ? 0.46 : 0.4;
  return paint(
    `<rect x="-.56" y="${-h}" width=".98" height="${2 * h}" rx=".1" fill="#3a3350" stroke="${INK}" stroke-width=".09"/><rect x="0" y="${-h}" width=".42" height="${2 * h}" rx=".1" fill="#d9714f" stroke="${INK}" stroke-width=".05"/><rect x=".42" y="-.15" width=".13" height=".3" rx=".04" fill="#d9dde6" stroke="${INK}" stroke-width=".06"/><path d="M-.5 ${f(-h + 0.13)}h.82" stroke="#fff" stroke-width=".06" opacity=".45"/>`,
  );
};

function sign(
  s: Spot,
  now: Record<string, number>,
  light: number,
  burnt: boolean,
  live: boolean,
  hot: number,
  volts: boolean,
) {
  const p = s.part;
  const turn = `rotate(${f((s.turn * 180) / Math.PI)}) scale(${p.turned ? -1 : 1} ${s.mirror ? -1 : 1})`;
  const g = (body: string) => `<g transform="${turn}">${body}</g>`;
  const on = live && Math.abs(now[p.id] ?? 0) > 1e-3 ? 1 : 0;
  let back = "",
    front = "";
  const half = bodyOf(p) / 2;
  let value = "";
  if (p.kind === "cell") {
    back = g(battery(p.volts));
    front = g(
      tube(`M.12 -.46V.46`, PINK, live ? 1 : 0.35, 0.1) + tube(`M-.12 -.22V.22`, PINK, live ? 1 : 0.35, 0.15),
    );
    value = p.name ?? (volts ? `${p.volts}V` : "");
  } else if (p.kind === "lamp") {
    back = bulb(live ? light : 0, burnt, p.id);
    const c = burnt ? "#8a8494" : GOLD;
    front =
      tube("M.42 0A.42 .42 0 1 1 -.42 0A.42 .42 0 1 1 .42 0", c, live ? light : 0, 0.09) +
      tube("M-.3 -.3L.3 .3M-.3 .3L.3 -.3", c, live ? light : 0, 0.08);
    if (burnt)
      front += `<path d="M.1 -.75q.18 -.14 .02 -.3t.06 -.3" stroke="#cfc8d6" stroke-width=".07" opacity=".8"/>`;
    value = p.name ?? "";
  } else if (p.kind === "switch") {
    back = g(
      paint(
        `<rect x="-.62" y="-.2" width="1.24" height=".5" rx=".1" fill="#4a4f66" stroke="${INK}" stroke-width=".08"/><rect x="-.56" y="-.14" width="1.12" height=".1" rx=".05" fill="#fff" opacity=".25"/>`,
      ),
    );
    const open = !p.shut;
    front = g(
      (open ? tube("M-.45 0L.26 -.52", GREEN, 0.5) : tube("M-.45 0H.45", GREEN, live ? 1 : 0.6)) +
        `<circle cx="-.45" r=".1" fill="${GREEN}" stroke="${INK}" stroke-width=".05"/><circle cx=".45" r=".1" fill="${GREEN}" stroke="${INK}" stroke-width=".05"/>`,
    );
  } else if (p.as === "meter") {
    back = `<circle r=".62" fill="#efe9da" stroke="${INK}" stroke-width=".1"/><path d="M-.42 -.2A.47 .47 0 0 1 .42 -.2" stroke="${INK}" stroke-width=".05"/><path d="M-.3 -.34l.05 .08M0 -.47v.09M.3 -.34l-.05 .08" stroke="${INK}" stroke-width=".05"/>`;
    front =
      tube("M.46 0A.46 .46 0 1 1 -.46 0A.46 .46 0 1 1 .46 0", ICE, on * 0.5, 0.07) +
      `<text y=".06" font-size="${(p.name ?? "").length > 2 ? 0.42 : 0.5}" fill="${INK}" text-anchor="middle" dominant-baseline="central" direction="ltr">${p.name ?? ""}</text>`;
  } else if (p.as === "bar") {
    const c = BAR[p.name ?? ""] ?? "#999";
    front = g(
      `<rect x="-.6" y="-.3" width="1.2" height=".6" rx=".08" fill="${c}" stroke="${INK}" stroke-width=".09"/><path d="M-.5 -.2H.5" stroke="#fff" stroke-width=".06" opacity=".4"/>`,
    );
    front += `<g transform="rotate(${Math.abs(Math.sin(s.turn)) > 0.5 ? -90 : 0})"><text font-size="${(p.name ?? "").length > 6 ? 0.25 : 0.34}" fill="${DARKTEXT.has(p.name ?? "") ? INK : "#fff"}" text-anchor="middle" dominant-baseline="central" direction="rtl">${p.name}</text></g>`;
  } else if (p.as === "thin") {
    const n = p.long ?? 1,
      k = p.strands ?? 1,
      w = 0.75 * n;
    for (let j = 0; j < k; j++) {
      const y = (j - (k - 1) / 2) * 0.3;
      let path = `M${f(-half)} 0L${f(-w / 2)} ${f(y)}`;
      for (let i = 0; i < n * 3; i++) path += `q.0625 -.2 .125 0t.125 0`;
      path += `L${f(half)} 0`;
      front += `<path d="${path}" stroke="${INK}" stroke-width=".13"/><path d="${path}" stroke="${p.name === "נחושת" ? "#ef8a5f" : p.name === "ברזל" ? "#aab1bd" : VIOLET}" stroke-width=".065"/>`;
    }
    front = g(front);
    value = p.name ?? "";
  } else if (p.as === "fuse") {
    back = g(
      paint(
        `<rect x="-.55" y="-.3" width="1.1" height=".6" rx=".12" fill="#bfe8ea" fill-opacity=".35" stroke="${INK}" stroke-width=".08"/><rect x="-.55" y="-.3" width=".24" height=".6" rx=".08" fill="#c9ced8" stroke="${INK}" stroke-width=".06"/><rect x=".31" y="-.3" width=".24" height=".6" rx=".08" fill="#c9ced8" stroke="${INK}" stroke-width=".06"/>`,
      ),
    );
    front = g(tube("M-.55 -.3H.55V.3H-.55ZM-.55 0H.55", RED, on * 0.7, 0.06));
    value = p.name ? (p.name === "?" ? "?" : `${p.name}A`) : "";
  } else if (p.kind === "resistor") {
    back = g(
      paint(
        `<path d="M-.72 -.34Q-.5 -.52 -.34 -.38H.34Q.5 -.52 .72 -.34V.34Q.5 .52 .34 .38H-.34Q-.5 .52 -.72 .34Z" fill="#d9c49a" stroke="${INK}" stroke-width=".08"/><path d="M-.3 -.36V.36M0 -.36V.36" stroke="#a83a1c" stroke-width=".13"/><path d="M.3 -.36V.36" stroke="#b98235" stroke-width=".13"/>`,
      ),
    );
    front = g(tube("M-.55 -.24H.55V.24H-.55Z", VIOLET, on * 0.8, 0.07));
    value = p.name ?? `${p.ohms}Ω`;
  } else if (p.kind === "block" && p.as !== "maybe") {
    front = g(
      `<circle cx="-.45" r=".1" fill="${CYAN}" stroke="${INK}" stroke-width=".05"/><circle cx=".45" r=".1" fill="${CYAN}" stroke="${INK}" stroke-width=".05"/>`,
    );
    if (p.mark === "?") front += word(0, 0, "?", 0.6, "#ffe9c9");
  }
  const at = `<g transform="translate(${f(s.at[0])} ${f(s.at[1])})">`;
  const inn = p.kind === "wire" && !p.as ? 0.55 : p.as === "maybe" ? 0.42 : 0.86;
  let text = "";
  if (p.mark && p.mark !== "?") {
    const big = p.as === "maybe" ? 0 : inn;
    const to: At = p.kind === "lamp" ? [-0.74, -0.62] : [-s.out[0] * big, -s.out[1] * big];
    text += `<g transform="translate(${f(to[0])} ${f(to[1])})"><circle r=".29" fill="${INK}" opacity=".78"/>${word(0, 0.01, p.mark, 0.42)}</g>`;
  }
  if (value)
    text +=
      p.kind === "lamp"
        ? word(1.02, -0.74, value, 0.4, "#ffe9c9")
        : word(s.out[0] * 0.95, s.out[1] * 0.84, value, 0.4, "#ffe9c9");
  return {
    back: back && `${at}${back}</g>`,
    front: `${at}${front}</g>`,
    text: text && `${at}${text}</g>`,
    hot,
  };
}

/** All stretches that hang together without a crossing, each in one piece, so that the little lights run on and on. */
function chains(wall: Wall, now: Record<string, number>, turned: ReadonlySet<string>) {
  const all: { points: At[]; of: Flow }[] = wall.lines
    .filter((l) => !l.maybe)
    .map((l) => ({ points: [...l.points], of: l.of }));
  for (const s of wall.spots) {
    const half = bodyOf(s.part) / 2;
    if (!half || s.part.kind === "block" || (s.part.kind === "switch" && !s.part.shut)) continue;
    const [x, y] = [Math.cos(s.turn) * half, Math.sin(s.turn) * half];
    all.push({
      points: [
        [s.at[0] - x, s.at[1] - y],
        [s.at[0] + x, s.at[1] + y],
      ],
      of: [s.part.id],
    });
  }
  const key = (p: At) => `${Math.round(p[0] * 200)},${Math.round(p[1] * 200)}`;
  const count = new Map<string, number>();
  for (const l of all)
    for (const p of [l.points[0], l.points.at(-1)] as At[]) count.set(key(p), (count.get(key(p)) ?? 0) + 1);
  for (let again = true; again; ) {
    again = false;
    for (const a of all) {
      const b = all.find(
        (o) =>
          o !== a &&
          key(o.points[0] as At) === key(a.points.at(-1) as At) &&
          count.get(key(o.points[0] as At)) === 2,
      );
      if (!b) continue;
      a.points.push(...b.points.slice(1));
      all.splice(all.indexOf(b), 1);
      again = true;
      break;
    }
  }
  return all.map((l) => ({ path: d(l.points), flow: along(l as never, now, turned) }));
}

export interface Drawn {
  html: string;
  wide: number;
  high: number;
}
/** `live`: the current may go. Before that all the little lights stand still, since the charges are in the wire already. */
export function draw(
  board: Board,
  laid: { side: number; mirror: boolean },
  live: boolean,
  volts: boolean,
): Drawn {
  const moments = rest(board);
  const last = moments.at(-1) ?? run(board);
  const burnt = new Set(moments.flatMap((m) => m.burnt));
  const wall = lay(board, laid);
  const turned = new Set(board.cells.filter((c) => c.turned).map((c) => c.id));
  const lamps = wall.spots.filter((s) => s.part.kind === "lamp");
  const power = (p: Leaf) => Math.abs((last.amps[p.id] ?? 0) * (last.volts[p.id] ?? 0));
  const light = (p: Leaf) =>
    Math.min(1, Math.sqrt(power(p) / (p.kind === "lamp" && p.good > 1 ? p.good ** 2 * p.ohms : 14)) * 1.05);
  const most = Math.max(...lamps.map((s) => light(s.part)), 0);
  const heat = live && last.short ? 1 : 0;
  const signs = wall.spots.map((s) =>
    sign(
      s,
      last.amps,
      last.short ? 0 : light(s.part) && most < 0.35 ? light(s.part) * 1.6 : light(s.part),
      live && burnt.has(s.part.id),
      live,
      heat,
      volts,
    ),
  );
  const flowing = (of: Flow) => of.some((id) => amps(last, id) > 1e-3);
  const lines = tubes(
    wall.lines
      .filter((l) => !l.maybe)
      .map((l) => ({
        path: d(l.points),
        colour: heat && flowing(l.of) ? RED : CYAN,
        on: live && flowing(l.of) ? 1 : 0.22,
      })),
  );
  const maybe = wall.lines
    .filter((l) => l.maybe)
    .map(
      (l) =>
        `<path d="${d(l.points)}" stroke="${INK}" stroke-width=".17" opacity=".6"/><path d="${d(l.points)}" stroke="#bff3ff" stroke-width=".08" stroke-dasharray=".02 .2"/>`,
    );
  const dots = chains(wall, last.amps, turned)
    .map(({ path, flow }) => {
      const v = live ? Math.sign(flow) * Math.min(2.6, 0.55 * Math.abs(flow) ** 0.6) : 0;
      return `<path class="dots" data-v="${Math.abs(flow) > 1e-3 ? f(v) : 0}" d="${path}"/>`;
    })
    .join("");
  const box = `viewBox="0 0 ${f(wall.wide)} ${f(wall.high)}"`;
  const spark = heat
    ? `<g transform="translate(${f(wall.wide / 2)} ${f(wall.high / 2)})">${word(0, 0, "קצר!", 0.7, "#ffb3a3")}</g>`
    : "";
  return {
    wide: wall.wide,
    high: wall.high,
    html: `<svg ${box} class="still" fill="none" stroke-linecap="round" stroke-linejoin="round">${signs.map((s) => s.back).join("")}${lines}${maybe.join("")}</svg><svg ${box} class="run" fill="none" stroke-linecap="round">${dots}</svg><svg ${box} class="over" fill="none" stroke-linecap="round" stroke-linejoin="round">${signs.map((s) => s.front).join("")}${signs.map((s) => s.text).join("")}${spark}</svg>`,
  };
}
