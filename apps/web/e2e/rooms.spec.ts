import { expect, test } from "@playwright/test";

// Needs a backend. CI starts a local Supabase for it. Until a game that players see is played together, the quiz checks it.
test.skip(!process.env.E2E_BACKEND || !process.env.VITE_WAITING_GAMES, "no backend, or a build for players");

test("two players on two devices play one game live", async ({ browser, baseURL }) => {
  const [host, guest] = await Promise.all(
    [0, 1].map(async () => (await browser.newContext({ baseURL: baseURL ?? "" })).newPage()),
  );
  if (!host || !guest) throw new Error("no pages");
  await Promise.all([host.goto("/#/game/quick-quiz"), guest.goto("/#/game/quick-quiz")]);

  await host.getByRole("button", { name: "חדר חדש: לוח הכפל" }).click();
  const code = await host.getByTestId("room-code").innerText();
  await expect(host.getByRole("button", { name: "מחכים לעוד שחקן" })).toBeDisabled();

  await guest.getByLabel("קוד מחבר").fill("ZZZZZZ");
  await guest.getByRole("button", { name: "להצטרף" }).click();
  await expect(guest.getByRole("alert")).toContainText("אין חדר פתוח");
  await guest.getByLabel("קוד מחבר").fill(code.toLowerCase());
  await guest.getByRole("button", { name: "להצטרף" }).click();
  await expect(guest.getByTestId("players").getByRole("listitem")).toHaveCount(2);
  await expect(host.getByTestId("players").getByRole("listitem")).toHaveCount(2);
  await host.screenshot({ path: `shots/${test.info().project.name}-7-room.png`, fullPage: true });

  await host.getByRole("button", { name: "מתחילים" }).click();
  await expect(guest.getByRole("heading", { name: "כמה הם 3 כפול 4?" })).toBeVisible();
  await guest.getByRole("button", { name: "12", exact: true }).click();
  await expect(host.getByRole("progressbar", { name: /^ההתקדמות של / })).toHaveAttribute(
    "aria-valuenow",
    "1",
  );
  await host.screenshot({ path: `shots/${test.info().project.name}-8-together.png`, fullPage: true });
});

test("a player can see their made-up name, change it and delete everything", async ({ page }) => {
  await page.goto("/#/game/quick-quiz");
  await page.getByRole("button", { name: "חדר חדש: לוח הכפל" }).click();
  await expect(page.getByTestId("room-code")).toBeVisible();
  await page.goto("/#/account");
  const name = page.getByTestId("nickname");
  await expect(name).toHaveText(/^[א-ת]+ \d{2,3}$/);
  const before = await name.innerText();
  await page.getByRole("button", { name: "שם אחר" }).click();
  await expect(name).not.toHaveText(before);
  await page.getByRole("button", { name: "מחיקת החשבון" }).click();
  await page.getByRole("button", { name: "למחוק הכול" }).click();
  await expect(name).toBeHidden();
  await expect(page.getByRole("button", { name: "כניסה עם Google" })).toBeVisible();
});
