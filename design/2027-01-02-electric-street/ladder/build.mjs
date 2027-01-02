// node build.mjs . <out.html> : the page of the ladder in one file, with the real exercises in it.
import { readFileSync, writeFileSync } from "node:fs";
import { build } from "vite";

const [, , pictures, out] = process.argv;
const here = new URL(".", import.meta.url).pathname;
const made = await build({
  configFile: false,
  root: here,
  logLevel: "warn",
  build: { write: false, minify: true, lib: { entry: `${here}page.ts`, formats: ["iife"], name: "ladder" } },
});
const code = made[0].output[0].code;
const data = (path, type) => `data:${type};base64,${readFileSync(path).toString("base64")}`;
const fonts = [
  ["Fredoka Variable", "fredoka", "hebrew", "U+0590-05FF"],
  ["Fredoka Variable", "fredoka", "latin", "U+0000-00FF,U+2000-206F"],
  ["Rubik Variable", "rubik", "hebrew", "U+0590-05FF"],
  ["Rubik Variable", "rubik", "latin", "U+0000-00FF,U+2000-206F"],
]
  .map(([name, file, set, range]) => {
    const path = new URL(
      `../../../node_modules/@fontsource-variable/${file}/files/${file}-${set}-wght-normal.woff2`,
      import.meta.url,
    ).pathname;
    return `@font-face{font-family:"${name}";src:url(${data(path, "font/woff2")});font-weight:300 900;unicode-range:${range}}`;
  })
  .join("\n");
writeFileSync(
  out,
  readFileSync(`${here}page.html`, "utf8")
    .replace("/*FONTS*/", () => fonts)
    .replace("url(TOP)", () => `url(${data(`${pictures}/top.webp`, "image/webp")})`)
    .replace("url(WALL)", () => `url(${data(`${pictures}/wall.webp`, "image/webp")})`)
    .replace("/*CODE*/", () => code.replaceAll("</script", "<\\/script")),
);
