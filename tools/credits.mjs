// Nothing of somebody else goes out without a credit (AGENTS.md). Libraries and fonts of the site are checked by its build
// (`apps/web/licences.ts`). Here: the files that the site and the app carry, and the libraries of the Android app.
const CARRIED = /^(packages|games|apps)\/.*\/(assets|public)\//;
const MEDIA =
  /^(packages|games|apps)\/(?!android\/android\/gradle\/).*\.(mp3|ogg|wav|m4a|webm|mp4|png|jpe?g|webp|avif|gif|svg|glb|gltf|bin|onnx|wasm|woff2?|ttf|otf)$/;
/** What the pictures and shapes are made from. It stays in the repository. */
const SOURCE = /^packages\/world\/model\//;

/** Every library that a build.gradle asks for, as group:name. */
export function libraries(gradle) {
  const code = gradle.replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, "");
  return [
    ...code.matchAll(/^\s*(?:implementation|api|runtimeOnly)\s*\(?\s*(?:platform\()?["']([\w.-]+:[\w.-]+)/gm),
  ].map((m) => m[1]);
}

/** Returns what is wrong, in words. */
export function checkCredits(files, credits, ours, gradle = "") {
  const problems = [];
  const starts = credits.flatMap((c) => (c.files ?? []).map((at) => [c.name, at]));
  const carried = files.filter((f) => (CARRIED.test(f) || MEDIA.test(f)) && !SOURCE.test(f));
  for (const f of carried)
    if (![...ours, ...starts.map(([, at]) => at)].some((at) => f.startsWith(at)))
      problems.push(
        `${f}: nobody says who made it. Check its licence, then add a row in apps/web/src/about/credits.ts, or its folder in ours.ts if it is all our own`,
      );
  for (const [name, at] of starts) {
    if (!carried.some((f) => f.startsWith(at)))
      problems.push(`credits.ts: "${name}" points to ${at}, and nothing is there`);
    if (ours.some((o) => at.startsWith(o) || o.startsWith(at)))
      problems.push(`${at}: it has a credit to "${name}", so it can't be in ours.ts too`);
  }
  const known = credits.flatMap((c) => c.android ?? []);
  for (const name of libraries(gradle))
    if (!known.some((at) => name.startsWith(at)))
      problems.push(`${name}: a library of the Android app with no row in apps/web/src/about/credits.ts`);
  return problems;
}
