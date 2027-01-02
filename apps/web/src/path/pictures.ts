/** The pictures of the mountain and of the hill before it. Each is brought when it is drawn. */
const all = import.meta.glob<string>("./pictures/*.webp", { query: "?url", import: "default" });
export const pictureOf = (name: string): Promise<string> =>
  all[`./pictures/${name}.webp`]?.() ?? Promise.reject(new Error(`No picture ${name}`));
/** Whoever plays, sitting on the grass, from behind. */
export const sitting = (character: string) => pictureOf(`sit-${character}`);
