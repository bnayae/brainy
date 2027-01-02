import { expect, type Page, test } from "@playwright/test";
import { stand } from "./menu";

const slow = { timeout: 90_000 };
const ADDRESS = "**/functions/v1/notes";
const box = (page: Page) => page.getByRole("dialog", { name: "אודות" });
/** As it looks once it has come in: on a slow machine a picture in the middle of that shows nothing yet. */
const shot = (page: Page, name: string) =>
  page.screenshot({
    path: `shots/${test.info().project.name}-notes-${name}.png`,
    animations: "disabled",
  });

/** Nothing here reaches the real box: what would be sent is caught, and answered as `status` says. */
async function catchNotes(page: Page, answer: { status: number }) {
  const sent: Record<string, unknown>[] = [];
  await page.route(ADDRESS, async (route) => {
    if (!answer.status) return route.abort("internetdisconnected");
    if (answer.status === 200) sent.push(route.request().postDataJSON());
    await route.fulfill({
      status: answer.status,
      headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" },
      json: { said: "kept" },
    });
  });
  return sent;
}
async function open(page: Page, address: string) {
  await page.addInitScript(() => Object.assign(window, { brainySteps: 4 }));
  // The board of wishes isn't asked for here (wishes.spec.ts).
  await page.route("**/functions/v1/wishes", (route) => route.abort());
  await page.goto(address);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await page.getByRole("button", { name: "הגדרות" }).click();
  await stand(page);
  await page.getByRole("region", { name: "הגדרות" }).getByRole("button", { name: "אודות" }).click();
  await box(page).getByRole("button", { name: "כותבים לנו" }).click();
  await expect(box(page).getByRole("button", { name: "להגדיל את הצילום" })).toBeVisible(slow);
}
/** Nothing runs off the side, and nothing is too small to read or to press. */
const wrong = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    for (const e of document.querySelectorAll<HTMLElement>(".nt *")) {
      const b = e.getBoundingClientRect();
      if (e.closest("svg, legend") || !b.width) continue;
      const name = `${e.tagName} ${(e.textContent || e.getAttribute("aria-label"))?.slice(0, 30)}`;
      if (b.left < -1 || b.right > innerWidth + 1) out.push(`off the side: ${name}`);
      if (/BUTTON|INPUT|TEXTAREA/.test(e.tagName) && Math.min(b.width, b.height) < 47.5)
        out.push(`small: ${name}`);
      if (e.textContent && Number.parseFloat(getComputedStyle(e).fontSize) < 16) out.push(`tiny: ${name}`);
      if (e.tagName === "BUTTON" && e.scrollWidth > e.clientWidth + 1) out.push(`cut: ${name}`);
    }
    return out;
  });

test.setTimeout(240_000);
test.use({ actionTimeout: 60_000 });

test("a note goes with the place and the picture, and the game stands where it was", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const sent = await catchNotes(page, { status: 200 });
  await open(page, "/#/game/geometry-triangles");
  const ask = await page.locator(".gt-ask h2").textContent();
  await expect(box(page).getByText(ask ?? "?", { exact: true })).toBeAttached();
  const go = box(page).getByRole("button", { name: "שליחה" });
  // Nothing was chosen yet.
  await go.click({ force: true });
  expect(sent).toHaveLength(0);
  expect(await wrong(page)).toEqual([]);
  await shot(page, "empty");

  await box(page).getByRole("button", { name: "משהו לא עובד" }).click();
  await box(page).getByRole("textbox", { name: "אפשר להוסיף" }).fill("המקל לא זז. 050-123 4567");
  const mail = box(page).getByRole("textbox", { name: "מייל" });
  await mail.fill("parent@example");
  await go.click();
  await expect(box(page).getByText("הורדנו מכאן מספר טלפון")).toBeVisible();
  await expect(box(page).getByRole("textbox", { name: "אפשר להוסיף" })).toHaveValue("המקל לא זז. •••");
  await expect(box(page).getByRole("alert")).toBeVisible();
  expect(sent).toHaveLength(0);
  expect(await wrong(page)).toEqual([]);
  await shot(page, "told");

  await mail.fill("parent@example.com");
  await box(page).getByRole("button", { name: "להגדיל את הצילום" }).click();
  await shot(page, "picture");
  await page.getByRole("button", { name: "להקטין את הצילום" }).click();
  await shot(page, "full");
  await go.click();
  await expect(page.getByText("הפתק נשלח, תודה!")).toBeVisible();
  await expect(box(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "הגדרות" })).toHaveCount(0);
  await shot(page, "sent");
  await expect(page.getByText("הפתק נשלח, תודה!")).toHaveCount(0);
  await expect(page.locator(".gt-ask h2")).toBeVisible();
  expect(await page.locator(".gt-ask h2").textContent()).toBe(ask);

  expect(sent).toHaveLength(1);
  const [note] = sent;
  expect(note).toMatchObject({
    source: "app",
    kind: "broken",
    words: "המקל לא זז. •••",
    email: "parent@example.com",
    about: { id: "geometry-triangles", ask, lang: "he" },
  });
  expect(String(note?.picture)).toMatch(/^data:image\/webp;base64,/);
  // Only what was shown goes, and nothing waits here any more.
  expect(Object.keys(note ?? {}).sort()).toEqual(
    ["about", "build", "email", "id", "kind", "picture", "sender", "source", "words"].sort(),
  );
  expect(await page.evaluate(() => localStorage.getItem("brainy.notes.wait"))).toBeNull();
  expect(errors).toEqual([]);
});

test("without the net a note waits here, and goes by itself", async ({ page }) => {
  const answer = { status: 0 };
  const sent = await catchNotes(page, answer);
  await open(page, "/#/place/fractions");
  await expect(box(page).getByText("אזור השברים").first()).toBeAttached();
  await box(page).getByRole("button", { name: "להוריד את הצילום" }).click();
  await expect(box(page).getByText("בלי צילום מסך")).toBeVisible();
  await box(page).getByRole("button", { name: "יש לי רעיון" }).click();
  await box(page).getByRole("button", { name: "שליחה" }).click();
  await expect(page.getByText("הפתק נשמר כאן")).toBeVisible();
  await shot(page, "waits");
  expect(await page.evaluate(() => localStorage.getItem("brainy.notes.wait"))).toContain("idea");

  answer.status = 200;
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ kind: "idea", about: { id: "fractions" } });
  expect(sent[0]).not.toHaveProperty("picture");
  expect(sent[0]).not.toHaveProperty("email");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("brainy.notes.wait"))).toBeNull();
});

test.describe("speaking", () => {
  // Only the build of the menu's round listens in the browser, and there the recognizer says what the test tells it to.
  test.skip(!process.env.VITE_VOICE, "this build has no voice in the browser");
  test("what one says is written, sentence after sentence, and the words alone are sent", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.SpeechRecognition = class {
        onstart?: () => void;
        onresult?: (e: unknown) => void;
        onend?: () => void;
        start() {
          w.say = (said: string, isFinal: boolean) => {
            this.onresult?.({ results: [Object.assign([{ transcript: said }], { isFinal })] });
            if (isFinal) this.onend?.();
          };
          w.turns = ((w.turns as number) ?? 0) + 1;
          setTimeout(() => this.onstart?.());
        }
        abort() {}
      };
    });
    const say = (said: string, last: boolean) =>
      page.evaluate(([s, l]) => (window as unknown as { say(s: string, l: boolean): void }).say(s, l), [
        said,
        last,
      ] as const);
    const turns = () => page.evaluate(() => (window as unknown as { turns?: number }).turns);
    const sent = await catchNotes(page, { status: 200 });
    await open(page, "/#/game/geometry-triangles");
    const words = box(page).getByRole("textbox", { name: "אפשר להוסיף" });
    await box(page).getByRole("button", { name: "יש לי רעיון" }).click();
    await shot(page, "say");
    await box(page).getByRole("button", { name: "להקליט" }).click();
    await expect(box(page).getByText(/^מקשיבים, אפשר לדבר/)).toBeVisible();
    await say("אני רוצה", false);
    await expect(words).toHaveValue("אני רוצה");
    expect(await wrong(page)).toEqual([]);
    await shot(page, "hears");
    await say("אני רוצה עוד שירים", true);
    await expect.poll(turns).toBe(2);
    await say("וגם ריקודים", false);
    await box(page).getByRole("button", { name: "לסיים את ההקלטה" }).click();
    await expect(words).toHaveValue("אני רוצה עוד שירים וגם ריקודים");
    expect(await wrong(page)).toEqual([]);
    await shot(page, "said");
    await box(page).getByRole("button", { name: "למחוק את המילים" }).click();
    await expect(words).toHaveValue("");
    await box(page).getByRole("button", { name: "להחזיר את המילים" }).click();
    await box(page).getByRole("button", { name: "שליחה" }).click();
    await expect.poll(() => sent.length).toBe(1);
    expect(sent[0]).toMatchObject({ kind: "idea", words: "אני רוצה עוד שירים וגם ריקודים" });
    expect(Object.keys(sent[0] ?? {}).sort()).toEqual(
      ["about", "build", "id", "kind", "picture", "sender", "source", "words"].sort(),
    );
  });
});
