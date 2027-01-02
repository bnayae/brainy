// Takes out of the Android app what isn't in its install, and puts it in the packs that Google Play brings later.
// Runs after `npm run android:sync` and before a bundle is built. An APK that wasn't split has everything inside.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const android = join(dirname(fileURLToPath(import.meta.url)), "android");
const install = join(android, "app/src/main/assets/public");
const list = join(install, "in-parts.json");
if (existsSync(list)) throw new Error("It is split already. Run `npm run android:sync` first");

const parts = JSON.parse(readFileSync(join(install, "later.json"), "utf8"));
for (const [part, files] of Object.entries(parts)) {
  const pack = join(android, "parts", part);
  if (!existsSync(join(pack, "build.gradle"))) throw new Error(`There is no pack for ${part} in ${pack}`);
  const assets = join(pack, "src/main/assets");
  rmSync(assets, { recursive: true, force: true });
  for (const file of files) {
    const to = join(assets, file);
    mkdirSync(dirname(to), { recursive: true });
    renameSync(join(install, file), to);
  }
  console.log(`${part}: ${files.length} files`);
}
// The picture that others show beside the address of the site. The app has no address, and nobody in it sees this.
rmSync(join(install, "share.jpg"), { force: true });
writeFileSync(list, JSON.stringify(parts));
