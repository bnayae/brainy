import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import vercel from "../../vercel.json" with { type: "json" };
import { laterPlugin } from "./later";
import { licencesPlugin } from "./licences";
import { openingPlugin } from "./opening";
import { textsPlugin } from "./texts";
import { versionPlugin } from "./version";
import { waitingPlugin } from "./waiting";

// `vite preview`, which the browser tests run on, sends the same headers as the live site,
// so a header that breaks a game fails in the tests. A local Supabase is added to the allowed addresses.
const local = process.env.VITE_SUPABASE_URL;
const sent = (source: string) => {
  // Found by its address and not by its place: a rule added before it once left the page without its headers here.
  const rules = vercel.headers.filter((rule) => rule.source === source);
  if (rules.length !== 1) throw new Error(`vercel.json: one rule for ${source}, and not ${rules.length}`);
  return rules.flatMap((rule) => rule.headers);
};
const headers = Object.fromEntries(
  sent("/(.*)").map(({ key, value }) => [
    key,
    local
      ? value.replace("connect-src 'self'", `connect-src 'self' ${local} ${local.replace("http", "ws")}`)
      : value,
  ]),
);

/** The files under assets/ have a new name whenever they change, so a browser keeps them (vercel.json). The preview too. */
const keepAssets = (): Plugin => ({
  name: "keep-assets",
  configurePreviewServer({ middlewares }) {
    middlewares.use((req, res, next) => {
      if (req.url?.startsWith("/assets/"))
        for (const { key, value } of sent("/assets/(.*)")) res.setHeader(key, value);
      next();
    });
  },
});

/**
 * Small pieces that the square brings every time it opens. Left alone, each of them becomes a file of its own once a new
 * game uses it too, and the opening asks for one file more (budgets.json). Together they are a few files, whoever uses them.
 */
const together = {
  walking: [
    "characters/hands",
    "characters/motion",
    "characters/powers/sparks",
    "characters/powers/strokes",
    "sea/boat",
    "sea/paint",
    "sea/place",
    "sea/sits",
    "street/fine",
    "street/looks/parts",
    "street/marks",
    "street/meter",
    "street/place/place",
    "street/rooftops/places",
    "street/scenery",
    "street/sun",
    "town/crossings",
    "town/onward",
    "town/walk",
    "town/way",
    "ways/far",
    "ways/kit",
    "ways/way",
    "yard/signs",
  ].map((file) => `/packages/world/src/${file}.ts`),
  pressing: [
    "/packages/ui/src/Door.tsx",
    "/packages/ui/src/Help.tsx",
    "/packages/ui/src/amount/Amount.tsx",
    "/packages/ui/src/amount/turn.ts",
    "/packages/ui/src/menu/topics.ts",
    "/packages/ui/src/run/Run.tsx",
    "/packages/ui/src/run/swipe.ts",
    "/packages/world/src/moves/keys.ts",
    "/packages/world/src/characters/powers/actions.tsx",
    "/packages/world/src/characters/tricks/drawings.tsx",
  ],
  powers: [
    "characters/charge",
    "characters/dial",
    "characters/powers/light",
    "characters/powers/move",
    "characters/powers/ray",
    "instruments/maker",
    "instruments/paint",
  ].map((file) => `/packages/world/src/${file}.ts`),
  learning: [
    "/games/street-tasks/src/logic/fractions/flow.ts",
    "/games/street-tasks/src/logic/fractions/picks.ts",
    "/games/street-tasks/src/logic/ladder.ts",
    "/games/street-tasks/src/view/acts.ts",
    "/games/street-tasks/src/view/countries/together.ts",
    "/games/street-tasks/src/view/drawings.ts",
    "/games/street-tasks/src/view/fractions/circles.ts",
    "/games/street-tasks/src/view/fractions/reach.ts",
    "/games/street-tasks/src/view/fractions/street.ts",
    "/games/street-tasks/src/view/goal.ts",
    "/games/street-tasks/src/view/reach.ts",
    "/games/street-tasks/src/view/sums.ts",
    "/packages/game-sdk/src/define.ts",
    "/packages/game-sdk/src/example.ts",
    "/packages/game-sdk/src/street.ts",
    "/packages/world/src/town/lab/elements.ts",
    "/packages/world/src/town/lab/glassware.ts",
    "/packages/world/src/town/lab/names.ts",
    "/packages/world/src/town/plays/choices.ts",
    "/packages/world/src/town/plays/craft.ts",
    "/packages/world/src/town/plays/fountain.ts",
    "/packages/world/src/town/plays/grounds.ts",
    "/packages/world/src/town/plays/named.ts",
    "/packages/world/src/town/plays/paint.ts",
    "/packages/world/src/town/plays/play.ts",
    "/packages/world/src/town/plays/stands.ts",
    "/packages/world/src/town/plays/things.ts",
  ],
};

/** Three streets have so much to learn from beside the way that it is a file of its own, which comes together with theirs. */
const beside = {
  maps: [
    /\/games\/street-tasks\/src\/(logic|view\/countries)\/(heights|hours|plates|sizes|trove)/,
    /\/games\/street-tasks\/src\/packs\/geo-(heights|hours|plates|sizes|trove)\.json/,
    /\/packages\/world\/src\/town\/plays\/(hours|island|plates|sizes|trove)\.ts/,
  ],
  pots: [
    /\/games\/street-tasks\/src\/(logic|view)\/(nights|plants)/,
    /\/games\/street-tasks\/src\/packs\/garden-nights\.json/,
    /\/packages\/world\/src\/town\/plays\/(plant|pots)\.ts/,
  ],
  // Only what it thinks with. What it shows needs this, and never the other way round.
  parts: [
    /\/games\/street-tasks\/src\/logic\/(made\/fractions|fractions\/\w+)\.ts/,
    /\/packages\/world\/src\/town\/plays\/(lanterns|mosaic|boards)\.ts/,
  ],
};

// base "./": the same build also runs from inside the Android app.
export default defineConfig({
  base: "./",
  plugins: [
    textsPlugin(),
    react(),
    licencesPlugin(),
    versionPlugin(),
    laterPlugin(),
    openingPlugin(),
    keepAssets(),
    waitingPlugin(),
  ],
  // Nothing is written into the code as data: the security headers of the site don't let it load.
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    rolldownOptions: {
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            // It brings the texts of the first file, which waits for them (texts.ts).
            ...((process.env.VITE_LANGUAGES ?? "he,en").includes(",")
              ? [
                  {
                    name: "language",
                    test: (id: string) => /[\\/]packages[\\/]language[\\/]/.test(id),
                  },
                ]
              : []),
            ...Object.entries(together).map(([name, files]) => ({
              name,
              test: (id: string) => files.some((file) => id.replaceAll("\\", "/").endsWith(file)),
            })),
            ...Object.entries(beside).map(([name, files]) => ({
              name,
              test: (id: string) => files.some((file) => file.test(id.replaceAll("\\", "/"))),
            })),
            // What the first file needs comes as one file too, and not in ten.
            { name: "first", tags: ["$initial" as const] },
          ],
        },
      },
    },
  },
  preview: { headers },
});
