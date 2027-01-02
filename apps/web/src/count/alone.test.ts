import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// The count stays on this device. To send any of it is another decision of an owner, and then this test changes with it.
it("nothing in the count can reach the network, and nothing else reads what it kept", () => {
  const here = "apps/web/src/count";
  const files = readdirSync(here).filter((f) => /\.tsx?$/.test(f) && !f.includes(".test."));
  expect(files).toContain("store.ts");
  for (const f of files) {
    const code = readFileSync(`${here}/${f}`, "utf8");
    expect(code, f).not.toMatch(
      /\bfetch\b|XMLHttpRequest|sendBeacon|WebSocket|EventSource|supabase|backend|https?:|new Image|document\.cookie/i,
    );
  }
  const all = readdirSync("apps/web/src", { recursive: true, encoding: "utf8" });
  const readers = all.filter(
    (f) => /\.tsx?$/.test(f) && readFileSync(`apps/web/src/${f}`, "utf8").includes("brainy.visits"),
  );
  expect(readers.filter((f) => !f.includes(".test."))).toEqual(["count/store.ts"]);
});
