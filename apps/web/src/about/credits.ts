import things from "./things.json" with { type: "json" };

/**
 * Everything in the app that somebody else made, one row for each: the About page and the texts of the licences come from
 * here. Whatever comes in adds its row in the same change, also when its maker asks for nothing. The build stops when a
 * library or a font goes out without one, and `npm run process` when a file or an Android library has none.
 */
export interface Credit {
  kind: Kind;
  /** The names stay as their makers write them, in every language. */
  name: string;
  by: string;
  licence: Licence;
  /** Its own page. */
  at: string;
  /** It isn't as its maker made it. Some licences ask to say so. */
  changed?: "cut" | "voices" | "models";
  /** Which packages it comes in, or which file inside one that carries work of someone else. */
  packages?: string[];
  /** Which files in the repository are it or carry it: how their paths begin. What is all ours is in `ours.ts`. */
  files?: string[];
  /** Which libraries of the Android app: how their names begin in `build.gradle`. */
  android?: string[];
  /** Where the full text of its licence is: a file in a package, or our copy in `licences/` with the line of its maker. */
  text?: { file: string } | { copy: "MIT" | "Apache-2.0"; notice: string };
  /** Goes out only in a build with accounts. */
  accounts?: true;
}
export type Kind = "music" | "voices" | "world" | "things" | "science" | "fonts" | "code";
export type Licence =
  | "CC BY 4.0"
  | "CC BY 3.0"
  | "CC0 1.0"
  | "Public domain"
  | "OFL 1.1"
  | "MIT"
  | "Apache 2.0"
  | "0BSD"
  | "OpenRAIL-M"
  | "Play Core Terms";

/** `shown`: the addresses stand next to the name, because the licence asks for them or has no text to carry. */
export const licences: Record<Licence, { at: string; shown?: true }> = {
  "CC BY 4.0": { at: "https://creativecommons.org/licenses/by/4.0/", shown: true },
  "CC BY 3.0": { at: "https://creativecommons.org/licenses/by/3.0/", shown: true },
  "CC0 1.0": { at: "https://creativecommons.org/publicdomain/zero/1.0/", shown: true },
  "Public domain": { at: "https://www.naturalearthdata.com/about/terms-of-use/", shown: true },
  "OFL 1.1": { at: "https://openfontlicense.org" },
  MIT: { at: "https://opensource.org/license/mit" },
  "Apache 2.0": { at: "https://www.apache.org/licenses/LICENSE-2.0" },
  "0BSD": { at: "https://opensource.org/license/0bsd" },
  "OpenRAIL-M": { at: "https://huggingface.co/spaces/bigscience/license", shown: true },
  "Play Core Terms": { at: "https://developer.android.com/guide/playcore/license", shown: true },
};

/** What comes alive between the two mirrors. */
const MIRRORS = "packages/world/assets/mirrors/things/";
const mirrored = ["pan", "goat", "boat"];
/** What one hears in the race by ear (packages/world/model/race/things.py). */
const RACE = "packages/world/assets/race/";
const raced = ["ship", "cap", "cup", "ball", "bag", "ladybug", "pan"];

export const credits: Credit[] = [
  // Songs of the band come here, with `changed: "cut"`. A song under CC BY needs its row before it may go out.
  {
    kind: "music",
    name: "Take the Lead",
    by: "Kevin MacLeod",
    licence: "CC BY 4.0",
    at: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100695",
    changed: "cut",
    files: ["packages/world/assets/music/take-the-lead-"],
  },
  {
    kind: "music",
    name: "Slow Burn",
    by: "Kevin MacLeod",
    licence: "CC BY 4.0",
    at: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100609",
    changed: "cut",
    files: ["packages/world/assets/music/slow-burn-"],
  },
  {
    kind: "music",
    name: "Semi-Funk",
    by: "Kevin MacLeod",
    licence: "CC BY 4.0",
    at: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100083",
    changed: "cut",
    files: ["packages/world/assets/music/semi-funk-"],
  },
  {
    kind: "music",
    name: "Spy Glass",
    by: "Kevin MacLeod",
    licence: "CC BY 4.0",
    at: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1500058",
    changed: "cut",
    files: ["packages/world/assets/music/spy-glass-"],
  },
  // The voices of the explanations (tools/explain). Each is blended from two readers of this collection.
  {
    kind: "voices",
    name: "LibriTTS-R",
    by: "Y. Koizumi et al., LibriVox",
    licence: "CC BY 4.0",
    at: "https://www.openslr.org/141/",
    changed: "voices",
    files: ["packages/world/assets/explain/"],
  },
  {
    kind: "voices",
    name: "BlueTTS",
    by: "Maxim Melichov, Supertone Inc.",
    licence: "OpenRAIL-M",
    at: "https://huggingface.co/notmax123/BlueV3-onnx",
    files: ["packages/world/assets/explain/"],
  },
  // Who says the words in the street of languages (tools/words), between its mirrors, and who calls them in the race by ear.
  {
    kind: "voices",
    name: "Kokoro-82M",
    by: "hexgrad",
    licence: "Apache 2.0",
    at: "https://huggingface.co/hexgrad/Kokoro-82M",
    text: { copy: "Apache-2.0", notice: "Kokoro-82M, by hexgrad" },
    files: [
      "packages/world/assets/words/",
      "packages/world/assets/mirrors/words/",
      "packages/world/assets/race/voices",
    ],
  },
  // The things of the street of languages (packages/world/model/things). Those without a row are our own. The collection is
  // Objaverse, and each thing has the page of its maker.
  ...things.map(
    ({ name, by, id, word }): Credit => ({
      kind: "things",
      name,
      by,
      licence: "CC BY 4.0",
      at: `https://sketchfab.com/3d-models/${id}`,
      changed: "models",
      // The pan, the goat and the boat also come alive between the two mirrors, and some are in the race by ear.
      files: [
        "packages/world/assets/words/",
        ...(mirrored.includes(word) ? [MIRRORS] : []),
        ...(raced.includes(word) ? [RACE] : []),
      ],
    }),
  ),
  // The living things in the laboratory (packages/world/src/town/plays/shapes.ts). The whale, the tuna and the moth are our own.
  {
    kind: "things",
    name: "Game Icons",
    by: "Delapouite, Lorc",
    licence: "CC BY 3.0",
    at: "https://game-icons.net",
  },
  // These two ask for nothing. We thank them all the same.
  {
    kind: "world",
    name: "MakeHuman",
    by: "MakeHuman community",
    licence: "CC0 1.0",
    at: "https://static.makehumancommunity.org",
    files: ["packages/world/assets/characters/"],
  },
  {
    kind: "world",
    name: "Natural Earth",
    by: "Kelso and Patterson",
    licence: "Public domain",
    at: "https://www.naturalearthdata.com",
    files: ["packages/world/assets/town/countries/", "packages/world/assets/town/globe/"],
  },
  // The flags that have a picture on them, such as the eagle of Egypt (packages/world/model/sheets).
  {
    kind: "world",
    name: "flag-icons",
    by: "Panayiotis Lipiridis",
    licence: "MIT",
    at: "https://github.com/lipis/flag-icons",
    files: ["packages/world/assets/town/flags/"],
    text: { copy: "MIT", notice: "Copyright (c) 2013 Panayiotis Lipiridis" },
  },
  // The two proteins of the street of chemistry (packages/world/model/proteins.py).
  {
    kind: "science",
    name: "PDB 2XHE: Unc18-syntaxin 1",
    by: "Pawel Burkhardt et al., PNAS 108, 15264 (2011)",
    licence: "CC0 1.0",
    at: "https://doi.org/10.2210/pdb2XHE/pdb",
  },
  // The bones, the heart and the brain of the hall of skeletons (packages/world/model/body): posed, and made lighter.
  {
    kind: "science",
    name: "BodyParts3D 4.0",
    by: "© The Database Center for Life Science",
    licence: "CC BY 4.0",
    at: "https://doi.org/10.1093/nar/gkn613",
    changed: "models",
    files: ["packages/world/assets/town/body/"],
  },
  // Who made them fit for the browser, where we took them from.
  {
    kind: "science",
    name: "A Bússola MED, human-atlas",
    by: "A Bússola Notes, ashemag",
    licence: "CC BY 4.0",
    at: "https://www.abussoladraw.com.br/med.html",
    changed: "models",
    files: ["packages/world/assets/town/body/"],
  },
  // The bones of the dog, which also gave the flying fox its head and its chest.
  {
    kind: "science",
    name: "dm_control",
    by: "The dm_control Authors",
    licence: "Apache 2.0",
    at: "https://github.com/google-deepmind/dm_control",
    changed: "models",
    files: ["packages/world/assets/town/body/"],
    text: { copy: "Apache-2.0", notice: "Copyright The dm_control Authors" },
  },
  {
    kind: "fonts",
    name: "Rubik",
    by: "The Rubik Project Authors",
    licence: "OFL 1.1",
    at: "https://github.com/googlefonts/rubik",
    packages: ["@fontsource-variable/rubik"],
    text: { file: "@fontsource-variable/rubik/LICENSE" },
  },
  {
    kind: "fonts",
    name: "Fredoka",
    by: "The Fredoka Project Authors",
    licence: "OFL 1.1",
    at: "https://github.com/hafontia/Fredoka-One",
    packages: ["@fontsource-variable/fredoka"],
    text: { file: "@fontsource-variable/fredoka/LICENSE" },
  },
  {
    kind: "code",
    name: "three.js",
    by: "three.js authors",
    licence: "MIT",
    at: "https://threejs.org",
    packages: ["three"],
    text: { file: "three/LICENSE" },
  },
  {
    kind: "code",
    name: "React",
    by: "Meta Platforms",
    licence: "MIT",
    at: "https://react.dev",
    packages: ["react", "react-dom", "scheduler"],
    text: { file: "react/LICENSE" },
  },
  {
    kind: "code",
    name: "meshoptimizer",
    by: "Arseny Kapoulkine",
    licence: "MIT",
    at: "https://github.com/zeux/meshoptimizer",
    packages: [
      "three/examples/jsm/libs/meshopt_decoder.module.js",
      "three/examples/jsm/libs/meshopt_simplifier.module.js",
    ],
    text: { copy: "MIT", notice: "Copyright (C) 2016-2026, by Arseny Kapoulkine" },
  },
  {
    kind: "code",
    name: "Zod",
    by: "Colin McDonnell",
    licence: "MIT",
    at: "https://zod.dev",
    packages: ["zod"],
    text: { file: "zod/LICENSE" },
  },
  {
    kind: "code",
    name: "Supabase",
    by: "Supabase",
    licence: "MIT",
    at: "https://supabase.com",
    packages: [
      "@supabase/supabase-js",
      "@supabase/auth-js",
      "@supabase/functions-js",
      "@supabase/postgrest-js",
      "@supabase/realtime-js",
      "@supabase/storage-js",
      "iceberg-js",
    ],
    text: { file: "@supabase/supabase-js/LICENSE" },
    accounts: true,
  },
  {
    kind: "code",
    name: "Phoenix",
    by: "Chris McCord",
    licence: "MIT",
    at: "https://www.phoenixframework.org",
    packages: ["@supabase/phoenix"],
    text: { file: "@supabase/phoenix/LICENSE.md" },
    accounts: true,
  },
  {
    kind: "code",
    name: "tslib",
    by: "Microsoft",
    licence: "0BSD",
    at: "https://github.com/microsoft/tslib",
    packages: ["tslib"],
    text: { file: "tslib/LICENSE.txt" },
    accounts: true,
  },
  // What only the Android app carries.
  {
    kind: "code",
    name: "Capacitor",
    by: "Drifty",
    licence: "MIT",
    at: "https://capacitorjs.com",
    packages: ["@capacitor/android", "@capacitor/core"],
    text: { file: "@capacitor/android/LICENSE" },
  },
  {
    kind: "code",
    name: "Capacitor App",
    by: "Ionic",
    licence: "MIT",
    at: "https://capacitorjs.com",
    packages: ["@capacitor/app"],
    text: { file: "@capacitor/app/LICENSE" },
  },
  {
    kind: "code",
    name: "AndroidX",
    by: "The Android Open Source Project",
    licence: "Apache 2.0",
    at: "https://developer.android.com/jetpack/androidx",
    android: ["androidx."],
    text: { copy: "Apache-2.0", notice: "Copyright The Android Open Source Project" },
  },
  {
    kind: "code",
    name: "Kotlin",
    by: "JetBrains",
    licence: "Apache 2.0",
    at: "https://kotlinlang.org",
    text: {
      copy: "Apache-2.0",
      notice: "Copyright JetBrains s.r.o. and Kotlin Programming Language contributors",
    },
  },
  {
    kind: "code",
    name: "Guava",
    by: "The Guava Authors",
    licence: "Apache 2.0",
    at: "https://github.com/google/guava",
    text: { copy: "Apache-2.0", notice: "Copyright The Guava Authors" },
  },
  {
    kind: "code",
    name: "JSpecify",
    by: "The JSpecify Authors",
    licence: "Apache 2.0",
    at: "https://jspecify.dev",
    text: { copy: "Apache-2.0", notice: "Copyright The JSpecify Authors" },
  },
  {
    kind: "code",
    name: "Google Play Core",
    by: "Google",
    licence: "Play Core Terms",
    at: "https://developer.android.com/guide/playcore",
    android: ["com.google.android.play:"],
  },
];
