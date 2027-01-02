import { Texture } from "three";
import { bytes, kindOf } from "../street/load";

/** A picture for a surface, no larger than `max` on its longer side. */
export async function picture(url: string, max: number, count: (n: number) => void, signal: AbortSignal) {
  const blob = new Blob([await bytes(url, count, signal)], { type: kindOf(url) });
  let image = await createImageBitmap(blob, { imageOrientation: "flipY", premultiplyAlpha: "none" });
  const big = Math.max(image.width, image.height);
  if (big > max) {
    const less = await createImageBitmap(image, {
      resizeWidth: Math.round((image.width * max) / big),
      resizeHeight: Math.round((image.height * max) / big),
      resizeQuality: "medium",
    });
    image.close();
    image = less;
  }
  const t = new Texture(image);
  t.flipY = false;
  t.anisotropy = 4;
  t.needsUpdate = true;
  t.onUpdate = () => image.close();
  return t;
}
