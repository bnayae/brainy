/**
 * Everything in the app that somebody else made, one row for each: the About page and the texts of the licences come from
 * here. A new song, font or library adds one row. The build stops when a library or a font goes out without one.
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
  changed?: "cut";
  /** Which packages it comes in, or which file inside one that carries work of someone else. */
  packages?: string[];
  /** Where the full text of its licence is: a file in a package, or our copy in `licences/` with the line of its maker. */
  text?: { file: string } | { copy: "MIT" | "Apache-2.0"; notice: string };
  /** Goes out only in a build with accounts. */
  accounts?: true;
}
export type Kind = "music" | "maps" | "science" | "fonts" | "code";
export type Licence = "CC BY 4.0" | "OFL 1.1" | "MIT" | "Apache 2.0" | "0BSD" | "CC0 1.0" | "Public domain";

/** `shown`: the licence asks for the addresses next to the name. For the others its text is enough. */
export const licences: Record<Licence, { at: string; shown?: true }> = {
  "CC BY 4.0": { at: "https://creativecommons.org/licenses/by/4.0/", shown: true },
  "OFL 1.1": { at: "https://openfontlicense.org" },
  MIT: { at: "https://opensource.org/license/mit" },
  "Apache 2.0": { at: "https://www.apache.org/licenses/LICENSE-2.0" },
  "0BSD": { at: "https://opensource.org/license/0bsd" },
  "CC0 1.0": { at: "https://creativecommons.org/publicdomain/zero/1.0/", shown: true },
  // Nothing is asked for, and the credit goes here all the same.
  "Public domain": { at: "https://www.naturalearthdata.com/about/terms-of-use/", shown: true },
};

export const credits: Credit[] = [
  // Songs of the band come here, with `changed: "cut"`. A song under CC BY needs its row before it may go out.
  {
    kind: "music",
    name: "Take the Lead",
    by: "Kevin MacLeod",
    licence: "CC BY 4.0",
    at: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100695",
    changed: "cut",
  },
  {
    kind: "music",
    name: "Slow Burn",
    by: "Kevin MacLeod",
    licence: "CC BY 4.0",
    at: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100609",
    changed: "cut",
  },
  {
    kind: "music",
    name: "Semi-Funk",
    by: "Kevin MacLeod",
    licence: "CC BY 4.0",
    at: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100083",
    changed: "cut",
  },
  {
    kind: "music",
    name: "Spy Glass",
    by: "Kevin MacLeod",
    licence: "CC BY 4.0",
    at: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1500058",
    changed: "cut",
  },
  // The borders, the coasts and the rivers of the globe in the street of countries.
  {
    kind: "maps",
    name: "Natural Earth",
    by: "Tom Patterson, Nathaniel Vaughn Kelso",
    licence: "Public domain",
    at: "https://www.naturalearthdata.com",
  },
  // The two proteins of the street of chemistry (packages/world/model/proteins.py).
  {
    kind: "science",
    name: "PDB 2XHE: Unc18-syntaxin 1",
    by: "Pawel Burkhardt et al., PNAS 108, 15264 (2011)",
    licence: "CC0 1.0",
    at: "https://doi.org/10.2210/pdb2XHE/pdb",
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
    packages: ["three/examples/jsm/libs/meshopt_decoder.module.js"],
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
];
