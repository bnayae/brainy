// Keeps one look everywhere (docs/design-guideline.md). A look is changed in packages/ui, and then it changes in every
// place at once. So nothing outside packages/ui may have colours, corners, shadows or a panel of its own.
const HOME = "packages/ui/";
const TOKENS = "packages/ui/src/tokens.css";
const RAW = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch|oklab|lab|lch)a?\(/i;
/** Only a panel has these, and the panel is `.b-panel`, `.b-card` or `Message` in packages/ui. */
const PANEL = /corner-shape|backdrop-filter|var\(--veil\)/;
/** The words of a look inside the 3D world: `sign.back` is the soft shade behind them, and only `lettering` paints it. */
const BOX = /\bsign\.back\b/;
/** What is painted in words is read in the direction of the language: `dir` from @brainy/language. */
const SIDED = /\.direction = "rtl"|(?:Intl\.\w+|toLocale\w*)\("he"/;
/** Where `lettering` is. */
const WRITES = ["packages/world/src/street/marks.ts"];
/** The fade at the end of the menu's list, which stands still and is small. */
const MASKS = ["packages/ui/src/menu/menu.css"];
/** The build keeps only the last of the two, and Chrome doesn't know the old name. */
const LOST = /(?<![-\w])backdrop-filter\s*:[^;]*;\s*-webkit-backdrop-filter/;
const ROUND = /^(?:0|50%|var\(--(?:pill|radius)\)|\s)+$/;

const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
/** Every rule without the ones that hold others, such as a media query. */
const rules = (css) =>
  [...css.matchAll(/([^{};]+)\{([^{}]*)\}/g)].map(([, name, inside]) => ({
    name: name.trim(),
    lines: inside
      .split(";")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()]),
  }));

/** `read` gives the text of a file. Returns what is wrong, in words. */
export function checkLooks(files, read) {
  const problems = [];
  const code = files.filter((f) => /^(apps|games|packages)\/.*\.(css|tsx?)$/.test(f) && !/\.test\./.test(f));
  const known = new Set(
    code.flatMap((f) => [...read(f).matchAll(/(--[\w-]+)["']?\]?\s*:/g)].map((m) => m[1])),
  );
  for (const f of code) {
    const say = (text) => problems.push(`${f}: ${text}`);
    if (/\.tsx$/.test(f) && /^(apps|games)\//.test(f)) {
      const raw = read(f).match(/["'`](#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([^"'`]*)["'`]/i)?.[1];
      if (raw) say(`"${raw}": colours come only from ${TOKENS}`);
    }
    if (/\.tsx?$/.test(f) && !WRITES.includes(f) && BOX.test(read(f)))
      say("words over the world have no box: use lettering() from packages/world/src/street/marks.ts");
    if (/\.tsx?$/.test(f) && SIDED.test(read(f)))
      say("words go by the language that was chosen: use `dir` and `language` from @brainy/language");
    if (!f.endsWith(".css")) continue;
    const css = strip(read(f));
    if (LOST.test(css))
      say("write -webkit-backdrop-filter before backdrop-filter, or the build drops the blur");
    // One with a value of its own beside it, such as var(--n, 0), may be missing.
    for (const [, name] of css.matchAll(/var\((--[\w-]+)\s*\)/g))
      if (!known.has(name)) say(`${name} isn't in ${TOKENS} any more: use what took its place`);
    if (f === TOKENS) continue;
    for (const { name, lines } of rules(css)) {
      const own = (text) => say(`"${name}" ${text}`);
      let filled = false;
      let soft = false;
      for (const [what, value] of lines) {
        if (RAW.test(value)) own(`has a colour of its own (${value}): colours come only from ${TOKENS}`);
        if (/^(-webkit-)?mask/.test(what) && !MASKS.includes(f))
          own("has a mask over the world, which can bring a phone down (docs/speed.md): use filter: blur()");
        if (f.startsWith(HOME)) continue;
        if (/^font(-family)?$/.test(what) && !/var\(--font-|^(inherit|0)/.test(value))
          own(`has a font of its own (${value}): use var(--font-title) or var(--font-text)`);
        if (PANEL.test(`${what}: ${value}`)) own("is a panel of its own: use Message, .b-panel or .b-card");
        if (what === "box-shadow" && value !== "none" && !/var\(--(halo|lift)\)/.test(value))
          own("has a shadow of its own: use var(--lift)");
        if (/^border(-[\w-]+)?-radius$/.test(what)) {
          if (!ROUND.test(value)) own(`has corners of its own (${value}): use var(--radius) or var(--pill)`);
          soft ||= value.includes("--radius");
        }
        filled ||= /^background(-color)?$/.test(what) && !/^(none|transparent)$/.test(value);
      }
      if (filled && soft) own("is a panel of its own: use Message, .b-panel or .b-card");
    }
  }
  return [...new Set(problems)];
}
