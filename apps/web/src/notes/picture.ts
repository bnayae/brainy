import { type Before, LONG } from "./before";

/** The most that a picture may weigh, in bytes (supabase/functions/notes/check.ts takes a little more). */
const MOST = 80_000;
const sizeOf = (address: string) => ((address.length - address.indexOf(",") - 1) * 3) / 4;

/** The words and the buttons are drawn by the browser itself, from a copy of them with the looks that they have here. */
function over(before: Before, scale: number): Promise<HTMLImageElement | undefined> {
  if (!before.over) return Promise.resolve(undefined);
  const rules = [...document.styleSheets].flatMap((sheet) => {
    try {
      return [...sheet.cssRules].filter((r) => !(r instanceof CSSFontFaceRule)).map((r) => r.cssText);
    } catch {
      return [];
    }
  });
  const body = document.createElement("body");
  const { look } = document.documentElement.dataset;
  if (look) body.dataset.look = look;
  body.dir = document.documentElement.dir;
  body.append(before.over.cloneNode(true));
  const style = document.createElement("style");
  style.textContent = `${rules.join("\n")}\nbody,.b-frame{background:none!important}*{animation:none!important;transition:none!important}`;
  body.prepend(style);
  const { width, height } = before;
  const drawn = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}"${look ? ` data-look="${look}"` : ""}><foreignObject width="${width}" height="${height}">${new XMLSerializer().serializeToString(body)}</foreignObject></svg>`;
  return new Promise((done) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => done(undefined);
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(drawn)}`;
  });
}

/** The screen before the menu as one small picture, or nothing when this device can't make one. */
export async function pictureOf(before: Before): Promise<string | undefined> {
  try {
    const scale = Math.min(1, LONG / Math.max(before.width, before.height));
    const all = document.createElement("canvas");
    all.width = Math.round(before.width * scale);
    all.height = Math.round(before.height * scale);
    const pen = all.getContext("2d");
    if (!pen) return;
    pen.fillStyle = getComputedStyle(document.body).backgroundColor;
    pen.fillRect(0, 0, all.width, all.height);
    const world = await before.world;
    const { x = 0, y = 0, width = 0, height = 0 } = world?.at ?? {};
    if (world) pen.drawImage(world.picture, x * scale, y * scale, width * scale, height * scale);
    const words = await over(before, scale);
    if (words) pen.drawImage(words, 0, 0, all.width, all.height);
    else if (!world) return;
    for (const quality of [0.72, 0.5, 0.3]) {
      // A browser that knows no webp gives a png instead, and that is too heavy.
      const webp = all.toDataURL("image/webp", quality);
      const address = webp.startsWith("data:image/webp") ? webp : all.toDataURL("image/jpeg", quality);
      if (sizeOf(address) <= MOST) return address;
    }
  } catch {
    // A note without a picture is a note all the same.
  }
}
