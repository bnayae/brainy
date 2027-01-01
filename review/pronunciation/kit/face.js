/** Her face, from the side as she is drawn, with a mouth that speaks. Everything a page needs is opened here. See README.md. */
import { View, SHOTS, VEIL } from "./view.js"; import { LIGHT } from "./light.js"; export { SHOTS, VEIL }; export { WORDS, wordAt, fast, long, clock } from "./words.js"; export { SOUNDS } from "./sounds.js";
const load = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
/** canvas: where she is drawn. base: the folder of the pictures. bare: nothing behind her, so that the page's own picture is seen. calm: for whoever asked for less motion. */
export async function openFace(canvas, { base = new URL("./", import.meta.url).href, bare = false, calm = false, ratio = 1 } = {}) {
  // the light of every position is kept as a picture: three numbers in every dot
  const [portrait, skin, lit] = await Promise.all(["portrait.webp", "skin.webp", "light.webp"].map((f) => load(base + f))), sheet = document.createElement("canvas"); sheet.width = lit.width; sheet.height = lit.height; const brush = sheet.getContext("2d", { willReadFrequently: true }); brush.drawImage(lit, 0, 0); const dots = brush.getImageData(0, 0, lit.width, lit.height).data, table = new Uint8Array(LIGHT.names.length * LIGHT.n);
  for (let i = 0, o = 0; o < table.length; i += 4) { table[o++] = dots[i]; table[o++] = dots[i + 1]; table[o++] = dots[i + 2]; }
  return new View(canvas, { portrait, skin, light: LIGHT, table, calm, ratio, bare });
}
