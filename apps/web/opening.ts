import type { Plugin } from "vite";

/** What the app opens with: itself, and the place that it opens in. */
const OPENS = ["/apps/web/src/main.tsx", "/apps/web/src/Town.tsx"];
/** Of a game only its sign is there, and nothing that checks content. Everything else comes with the game (docs/speed.md). */
const COMES_LATER = [
  /\/games\/[^/]+\/src\/(?!sign\.ts$)/,
  /\/packages\/game-sdk\/src\/define\.ts$/,
  /\/node_modules\/zod\//,
];

interface Chunk {
  imports: readonly string[];
  moduleIds: readonly string[];
}
/** The files that reached the opening and belong to a game, each with the file of the build that it is in. */
export function tooEarly(chunks: Record<string, Chunk>, opens: readonly string[] = OPENS): string[] {
  const path = (id: string) => id.replaceAll("\\", "/").split("?")[0] as string;
  const has = (c: Chunk, end: string) => c.moduleIds.some((id) => path(id).endsWith(end));
  const ways = opens.map((end) => {
    const name = Object.keys(chunks).find((n) => has(chunks[n] as Chunk, end));
    if (!name) throw new Error(`The opening isn't in the build: ${end}`);
    return name;
  });
  const seen = new Set<string>();
  for (let name = ways.pop(); name; name = ways.pop()) {
    if (seen.has(name)) continue;
    seen.add(name);
    ways.push(...(chunks[name]?.imports ?? []));
  }
  const found = [...seen].flatMap((name) =>
    (chunks[name]?.moduleIds ?? [])
      .map(path)
      .filter((id) => COMES_LATER.some((r) => r.test(id)))
      .map((id) => `${id.replace(/^.*?\/(?=(games|packages|node_modules)\/)/, "")} (${name})`),
  );
  // The games first: what checks their content only came along with them.
  return found.sort((a, b) => Number(b.startsWith("games/")) - Number(a.startsWith("games/")));
}

/** Stops a build where something of a game is loaded before anyone goes there, such as its texts. */
export const openingPlugin = (): Plugin => ({
  name: "opening",
  apply: "build",
  generateBundle(_, bundle) {
    const chunks = Object.fromEntries(
      Object.entries(bundle).flatMap(([name, it]) => (it.type === "chunk" ? [[name, it]] : [])),
    );
    const early = tooEarly(chunks);
    if (early.length)
      this.error(
        `The app opens with something that belongs to a game. Bring it with the game, and only its sign.ts before (docs/speed.md):\n  ${early.slice(0, 12).join("\n  ")}`,
      );
  },
});
