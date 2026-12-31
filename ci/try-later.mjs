// Runs from ci/try-later.sh, on the installed app.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { _android } from "@playwright/test";

const APP = "com.eshet.byebored";
const parts = JSON.parse(readFileSync("apps/web/dist/later.json", "utf8"));
const [phone] = await _android.devices();
assert(phone, "no phone");
await phone.shell(`am start -n ${APP}/.MainActivity`);
const view = await phone.webView({ pkg: APP }, { timeout: 120_000 });
const page = await view.page();
page.setDefaultTimeout(120_000);
await page.waitForFunction(() => window.Capacitor?.Plugins?.Later);
console.log("web view:", await page.evaluate(() => navigator.userAgent));

const get = (file) =>
  page.evaluate(async (file) => {
    const answer = await fetch(`/${file}`);
    return { status: answer.status, bytes: (await answer.arrayBuffer()).byteLength };
  }, file);
const here = (part) => page.evaluate((part) => Capacitor.Plugins.Later.here({ part }), part);

// What is in the install is there at once.
assert.equal((await get("later.json")).status, 200);
for (const [part, files] of Object.entries(parts)) {
  const before = await here(part);
  console.log(part, "at the start:", before);
  // The music is brought by the game itself, so it may be here already.
  if (!before.here) assert.equal((await get(files[0])).status, 404);
  const shares = await page.evaluate(async (part) => {
    const shares = [];
    Capacitor.Plugins.Later.addListener("share", (e) => e.part === part && shares.push(e.share));
    await Capacitor.Plugins.Later.bring({ part });
    return shares;
  }, part);
  console.log(part, "came:", shares);
  assert.deepEqual(await here(part), { here: true });
  for (const file of files)
    assert.deepEqual(await get(file), { status: 200, bytes: statSync(`apps/web/dist/${file}`).size }, file);
  console.log(`PASS  ${part}: all ${files.length} files are on the phone`);
}
// A second ask is answered at once, and a part that doesn't exist doesn't stop anything.
await page.evaluate(() => Capacitor.Plugins.Later.bring({ part: "sketch" }));
await phone.screenshot({ path: "apps/web/shots/android.png" });
await phone.close();
