import { tracks } from "@brainy/world/music";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import shelves from "../../../../packages/world/model/things/shelves.json" with { type: "json" };
import sources from "../../../../packages/world/model/things/sources.json" with { type: "json" };
import { english } from "../../../../packages/world/src/town/words/pack";
import android from "../../../android/package.json";
import { licenceTexts, sourceOf, withoutCredit } from "../../licences";
import { versionOf } from "../../version";
import { About } from "./About";
import { type Credit, credits, licences } from "./credits";
import things from "./things.json" with { type: "json" };
import { he } from "./words";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const song: Credit = {
  kind: "music",
  name: "A song",
  by: "Its maker",
  licence: "CC BY 4.0",
  at: "https://www.example.com/a-song",
  changed: "cut",
};
const show = (props: Partial<Parameters<typeof About>[0]> = {}) => {
  const onBack = vi.fn();
  const onInside = vi.fn();
  render(<About onInside={onInside} onBack={onBack} {...props} />);
  return { onBack, onInside };
};
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("the About page", () => {
  it("tells the story, and shows one kind of credit at a time", () => {
    show();
    expect(screen.getByText(he.headline)).toBeTruthy();
    expect(screen.getByText("Slow Burn")).toBeTruthy();
    press(he.kinds.fonts);
    expect(screen.getByText("Rubik")).toBeTruthy();
    expect(screen.queryByText("Slow Burn")).toBeNull();
    expect(screen.queryByText("three.js")).toBeNull();
    press(he.kinds.code);
    expect(screen.getByText("three.js")).toBeTruthy();
    expect(screen.queryByText("Rubik")).toBeNull();
  });
  it("offers no music while there is no song, and a new row is enough to show one", () => {
    show({ rows: credits.filter((c) => c.kind !== "music") });
    expect(screen.queryByRole("button", { name: he.kinds.music })).toBeNull();
    cleanup();
    show({ rows: [...credits, song] });
    // What CC BY asks for: the maker, the work and where it is, the licence and where it is, and that it was changed.
    const row = screen.getByText("A song").closest("li")?.textContent;
    for (const part of [
      "Its maker",
      "example.com/a-song",
      "CC BY 4.0",
      "creativecommons.org/licenses/by/4.0",
      he.changed.cut,
    ])
      expect(row).toContain(part);
  });
  it("says that the voices were made by a computer, and whose they are", () => {
    show();
    press(he.kinds.voices);
    expect(screen.getByText("הקולות בהסברים נוצרו במחשב, כל קול מערבוב של שני קוראים.")).toBeTruthy();
    const row = screen.getByText("LibriTTS-R").closest("li")?.textContent;
    for (const part of ["CC BY 4.0", "openslr.org/141", he.changed.voices]) expect(row).toContain(part);
  });
  it("shows what accounts need only when the app has accounts", () => {
    show();
    press(he.kinds.code);
    expect(screen.queryByText("Phoenix")).toBeNull();
    cleanup();
    show({ accounts: true });
    press(he.kinds.code);
    expect(screen.getByText("Phoenix")).toBeTruthy();
  });
  it("leads nowhere out of the app", () => {
    show({ rows: [...credits, song] });
    expect(document.querySelector("a")).toBeNull();
  });
  it("shows the version, and the way to a newer one only while there is one", async () => {
    show();
    // In a browser: the number alone.
    expect(screen.getByText(/^\d+\.\d+\.\d+$/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: he.update })).toBeNull();
    cleanup();

    const open = vi.fn(async () => {});
    const newer = vi.fn(async () => ({ newer: true }));
    const App = { getInfo: async () => ({ version: "1.2.3", build: "4567" }) };
    vi.stubGlobal("Capacitor", { Plugins: { App, Updates: { newer, open } } });
    show();
    fireEvent.click(await screen.findByRole("button", { name: he.update }));
    expect(open).toHaveBeenCalledOnce();
    expect(screen.getByText("1.2.3")).toBeTruthy();
    expect(screen.getByText("(4567)")).toBeTruthy();
    // It was updated meanwhile, and whoever comes back sees only the number.
    newer.mockResolvedValue({ newer: false });
    fireEvent(document, new Event("visibilitychange"));
    await waitFor(() => expect(screen.queryByRole("button", { name: he.update })).toBeNull());
    cleanup();

    // Without the net, Google Play gives no answer.
    newer.mockRejectedValue(new Error("no net"));
    show();
    await screen.findByText("(4567)");
    expect(screen.queryByRole("button", { name: he.update })).toBeNull();
  });
  it("goes back with its button and with Escape", () => {
    const { onBack, onInside } = show();
    press(he.texts);
    expect(onInside).toHaveBeenCalledWith("texts");
    press(he.back);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onBack).toHaveBeenCalledTimes(2);
  });
  it("shows the full licences", async () => {
    show({ inside: "texts" });
    expect(
      await screen.findAllByText(/SIL OPEN FONT LICENSE Version 1\.1/, { selector: "article p" }),
    ).toBeTruthy();
  });
});

describe("the number of the version", () => {
  it("comes from where the Android app is built, and a build without it stops", () => {
    expect(versionOf('  versionName "0.6.0"')).toBe("0.6.0");
    expect(() => versionOf("versionCode 1")).toThrow();
  });
});

describe("the credits", () => {
  it("have the text of every licence that asks for it, with the line of its maker", () => {
    // A licence that asks for its address instead has it on the page itself.
    const asks = credits.filter((c) => !licences[c.licence].shown);
    for (const c of asks) expect(c.text, c.name).toBeTruthy();
    const all = licenceTexts(credits);
    for (const c of asks) {
      const own = all.find((t) => t.of.some((n) => n.startsWith(c.name)));
      expect(own?.text.length, c.name).toBeGreaterThan(500);
      expect(`${own?.of.join()}${own?.text}`, c.name).toMatch(/copyright/i);
    }
  });
  it("name every piece that the band plays, and none that it doesn't", async () => {
    const rows = credits.filter((c) => c.kind === "music");
    const said = rows.map((c) => [c.name, c.by, c.licence, c.at, c.changed].join());
    const clips = await Promise.all(tracks.map((t) => t.clip()));
    const played = clips.map(({ credit: c }) => [c.title, c.by, c.license, c.source, "cut"].join());
    expect(said.sort()).toEqual([...new Set(played)].sort());
  });
  it("name the maker of every thing of the street of languages that isn't our own", () => {
    const rows = credits.filter((c) => c.kind === "things");
    expect(new Set(rows.map((c) => c.at)).size).toBe(rows.length);
    // The friends at the stations hold some things too.
    const words = [
      ...new Set([
        ...english.shelves.flatMap((s) => s.words.map((w) => w.id)),
        ...shelves.tenses,
        ...shelves.before,
        ...shelves.soon,
        ...shelves.past,
      ]),
    ];
    // Where each thing came from is written where it was made. What isn't there is our own.
    const from: Record<string, { id: string; name: string; by: string } | undefined> = sources;
    expect(things.map((t) => t.word)).toEqual(words.filter((w) => from[w]));
    for (const { word, name, by, id } of things) expect(from[word], word).toMatchObject({ id, name, by });
  });
  it("name everything that only the Android app carries", () => {
    const known = credits.flatMap((c) => c.packages ?? []);
    for (const name of Object.keys(android.dependencies)) expect(known).toContain(name);
  });
  it("are missed when a library, a font or work inside a library has none", () => {
    expect(sourceOf("/a/node_modules/@x/y/z.js?v=1")).toBe("@x/y");
    expect(sourceOf("/a/src/z.js")).toBeUndefined();
    const paths = ["node_modules/new-font/a.woff2", "node_modules/three/build/three.js", "src/main.tsx"];
    expect(withoutCredit(paths, credits)).toEqual(["new-font"]);
    expect(withoutCredit(["node_modules/three/examples/jsm/libs/other.js"], credits)).toHaveLength(1);
  });
});
