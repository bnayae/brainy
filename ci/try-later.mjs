// Runs from ci/try-later.sh, on the installed app. The phone is one for developers, so its web view lets itself be looked
// into also in the build of the store.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, statSync } from "node:fs";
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

// The app opens, and the player stands in the square. The phone is in English, and so is the app.
await page.getByRole("heading", { name: "Fountain Square", exact: true }).waitFor();
await page.locator(".b-loading").waitFor({ state: "hidden" });
mkdirSync("apps/web/shots", { recursive: true });
await phone.screenshot({ path: "apps/web/shots/android-square.png" });
console.log("PASS  the app opens in the square");

// What is in the install is there at once.
assert.equal((await get("later.json")).status, 200);
for (const [part, files] of Object.entries(parts)) {
  const before = await here(part);
  console.log(part, "at the start:", before);
  // The others are brought by the game itself, also those that come in the square, so they may arrive at any moment.
  if (!["english", "languages", "music", "physics", "places", "sea"].includes(part)) {
    assert.deepEqual(before, { here: false });
    assert.equal((await get(files[0])).status, 404);
  }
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
  // A sound that is here and that the phone can't unpack is a silent band.
  const sounds = files.filter((f) => /\.(mp3|m4a)$/.test(f));
  for (const file of sounds) {
    const seconds = await page.evaluate(async (file) => {
      const sound = await (await fetch(`/${file}`)).arrayBuffer();
      return (await new OfflineAudioContext(2, 1, 44_100).decodeAudioData(sound)).duration;
    }, file);
    // A word is short, and a song or an explanation never is.
    assert(
      seconds > (/^(mouths|languages|news|race|shelf_.*)$/.test(part) ? 0.2 : 15),
      `${file}: ${seconds} seconds`,
    );
  }
  if (sounds.length) console.log(`PASS  ${part}: the phone can play all ${sounds.length} sounds`);
  const pictures = files.filter((f) => /\.(webp|avif)$/.test(f));
  for (const file of pictures) {
    const wide = await page.evaluate(async (file) => {
      const picture = await createImageBitmap(await (await fetch(`/${file}`)).blob());
      const { width } = picture;
      picture.close();
      return width;
    }, file);
    assert(wide > 0, file);
  }
  if (pictures.length) console.log(`PASS  ${part}: the phone can open all ${pictures.length} pictures`);
}
// Whoever chose the drawn look gets it the next time the app opens, straight from the phone.
await page.evaluate(() => {
  localStorage.setItem("brainy.skin", "sketch");
  location.reload();
});
await page.waitForFunction(() => document.documentElement.dataset.look === "sketch");
console.log("PASS  the drawn look opens");
await phone.screenshot({ path: "apps/web/shots/android.png" });

// Android may take away the part of the web view that draws, mostly for want of memory. The game starts over then, and
// the app isn't closed.
const shell = async (command) => String(await phone.shell(command)).trim();
const before = await shell(`pidof ${APP}`);
await shell("su 0 pkill -9 -f webview:sandboxed_process");
for (let i = 0; !(await shell("logcat -d -s Byebored:E")).includes("onRenderProcessGone"); i++) {
  assert(i < 30, "nobody heard that the drawing was gone");
  await new Promise((done) => setTimeout(done, 1000));
}
await phone.close();
// The new one has the address of the one before, so one has to look at the phone afresh to find it.
const [again] = await _android.devices();
const square = (await (await again.webView({ pkg: APP }, { timeout: 60_000 })).page()).getByRole("heading", {
  name: "Fountain Square",
  exact: true,
});
await square.waitFor({ timeout: 120_000 });
assert.equal(String(await again.shell(`pidof ${APP}`)).trim(), before);
await again.screenshot({ path: "apps/web/shots/android-again.png" });
console.log("PASS  the game comes back when its drawing was taken away");
await again.close();
