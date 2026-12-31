// @vitest-environment node
import { beforeEach, expect, test, vi } from "vitest";
import { type Clip, pack } from "./clip";
import { Jukebox, type Track } from "./jukebox";

const track = (id: string): Track => ({
  id,
  file: `/${id}.mp3`,
  clip: async () => ({
    id,
    credit: { title: id, by: "Us", license: "CC0 1.0", source: "https://example.com" },
    seconds: 20,
    loud: pack(Array.from({ length: 400 }, () => 1)),
    low: pack(Array.from({ length: 400 }, () => 1)),
    beats: Array.from({ length: 40 }, (_, i) => i / 2),
    hits: [[4, 1]],
  }),
});
class Param {
  value = 1;
  to: number[] = [];
  setTargetAtTime(v: number) {
    this.to.push(v);
  }
}
class Node {
  gain = new Param();
  onended?: () => void;
  stopped = false;
  connect(to: unknown) {
    return to;
  }
  disconnect() {}
  start() {}
  stop() {
    this.stopped = true;
  }
}
const [gains, sources]: [Node[], Node[]] = [[], []];
const context = { currentTime: 10, outputLatency: 0.05 };
const mixer = { context: context as AudioContext, out: {} as AudioNode };
const missing = new Set<string>();

beforeEach(() => {
  gains.length = 0;
  sources.length = 0;
  missing.clear();
  context.currentTime = 10;
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
  });
  vi.stubGlobal("fetch", async (file: string) => ({
    ok: !missing.has(file),
    status: missing.has(file) ? 404 : 200,
    arrayBuffer: async () => new ArrayBuffer(8),
  }));
  vi.stubGlobal(
    "OfflineAudioContext",
    class {
      decodeAudioData = async () => ({});
    },
  );
  const kind = (list: Node[]) =>
    class extends Node {
      constructor() {
        super();
        list.push(this);
      }
    };
  vi.stubGlobal("GainNode", kind(gains));
  vi.stubGlobal("AudioBufferSourceNode", kind(sources));
});

test("one goes on while it plays: it stops, and never two at once", async () => {
  const box = new Jukebox([track("a"), track("b")]);
  await box.prepare();
  const now = box.play(mixer, 0.35);
  expect(now?.time).toBeCloseTo(-0.4);
  context.currentTime = 14.4;
  expect(now?.felt.beat).toBeCloseTo(8);
  now?.stop();
  expect(sources[0]?.stopped).toBe(true);
  expect(gains[0]?.gain.to).toEqual([0]);
  // The next show takes its place, with another one.
  await box.prepare();
  const next = box.play(mixer);
  expect(next?.clip.id).not.toBe(now?.clip.id);
  await box.prepare();
  box.play(mixer);
  expect(sources.map((s) => s.stopped)).toEqual([true, true, false]);
  sources[1]?.onended?.();
  expect(next?.over).toBe(true);
  box.dispose();
});

test("nothing waits for a clip that isn't there, and one that is missing makes room for another", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const box = new Jukebox([track("a"), track("b")], () => 0.99);
  expect(box.play(mixer)).toBeNull();
  await box.prepare();
  expect(box.play(mixer)).not.toBeNull();
  for (const id of ["a", "b"]) missing.add(`/${id}.mp3`);
  const none = new Jukebox([track("a"), track("b")]);
  await none.prepare();
  expect(none.play(mixer)).toBeNull();
  // It tries again, and once the net is back there is music.
  await none.prepare();
  missing.clear();
  await none.prepare();
  expect(none.play(mixer)).not.toBeNull();
  expect(new Jukebox([]).play(mixer)).toBeNull();
});

test("while only one clip is in the install, that one plays, whatever was drawn", async () => {
  const names = ["a", "b", "c", "d"];
  const box = new Jukebox(names.map(track));
  for (const id of ["a", "b", "d"]) missing.add(`/${id}.mp3`);
  for (let i = 0; i < 5; i++) {
    await box.prepare();
    expect(box.play(mixer)?.clip.id).toBe("c");
  }
});

test("with the sound off the band still has something to play by", async () => {
  const box = new Jukebox([track("a")]);
  await box.prepare();
  const now = box.play(null);
  expect(now?.over).toBe(false);
  expect(sources).toHaveLength(0);
  now?.stop();
  expect(now?.over).toBe(true);
});

test("a clip that is still on its way when one leaves is never heard", async () => {
  let come = () => {};
  const late = {
    ...track("a"),
    clip: () => new Promise<Clip>((done) => (come = async () => done(await track("a").clip()))),
  };
  const box = new Jukebox([late]);
  const loading = box.prepare();
  box.dispose();
  come();
  await loading;
  expect(box.play(mixer)).toBeNull();
  await box.prepare();
  expect(box.play(mixer)).toBeNull();
  expect(sources).toHaveLength(0);
});
