// Cuts a long piece of music into clips for the band, and writes what the band has to know about each of them.
//
//   node tools/music/cut.mjs <file> --id <short-name> --title "<title>" --by "<who made it>"
//        --license "CC BY 4.0" --source <page> [--count 3] [--most 30] [--least 18] [--out <folder>]
//
// It needs ffmpeg. The whole piece stays out of the repository: only the clips go in.
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { pack } from "../../packages/world/src/music/clip.ts";
import { cuts } from "../../packages/world/src/music/cut.ts";
import { hitsOf } from "../../packages/world/src/music/hits.ts";
import { listen } from "../../packages/world/src/music/listen.ts";

const RATE = 22_050;
/** All clips are equally loud, so nobody has to reach for the volume. */
const EVEN = "loudnorm=I=-16:TP=-1.5:LRA=11";
const ffmpeg = (...args) =>
  execFileSync("ffmpeg", ["-v", "error", "-nostdin", "-y", ...args], { maxBuffer: 1e9 });

/** The sound of a file in one channel. */
export function samplesOf(file) {
  const raw = ffmpeg("-i", file, "-vn", "-ac", "1", "-ar", `${RATE}`, "-f", "f32le", "-");
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
}

/** Cuts one piece into the folder. Returns the clips. */
export function cut(file, { id, credit, out, ...how }) {
  mkdirSync(out, { recursive: true });
  return cuts(listen(samplesOf(file), RATE), how).map(({ from, to, fade }, i) => {
    const name = `${id}-${i + 1}`;
    const seconds = to - from;
    // A sound that begins in the middle of a wave clicks, so it comes in over a few thousandths of a second.
    const filter = [
      EVEN,
      "aresample=44100",
      "afade=t=in:d=0.012",
      `afade=t=out:st=${(seconds - fade).toFixed(3)}:d=${fade}:curve=qsin`,
    ].join();
    const mp3 = `${out}/${name}.mp3`;
    const where = ["-ss", from.toFixed(3), "-t", seconds.toFixed(3), "-i", file];
    ffmpeg(...where, "-vn", "-map_metadata", "-1", "-af", filter, "-c:a", "libmp3lame", "-b:a", "96k", mp3);
    // What is written is what is heard in the end: the clip itself is listened to, and not the piece.
    const heard = listen(samplesOf(mp3), RATE);
    const short = (v) => Math.round(v * 1000) / 1000;
    const clip = {
      id: name,
      credit,
      seconds: short(heard.seconds),
      loud: pack(heard.loud),
      low: pack(heard.low),
      beats: heard.beats.map(short),
      hits: hitsOf(heard, heard.seconds - fade * 0.7).map(([at, much]) => [short(at), short(much)]),
    };
    writeFileSync(`${out}/${name}.json`, `${JSON.stringify(clip)}\n`);
    return { ...clip, from, to, fade, bytes: statSync(mp3).size };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const text = { type: "string" };
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: Object.fromEntries(
      ["id", "title", "by", "license", "source", "count", "most", "least", "out"].map((k) => [k, text]),
    ),
  });
  const missing = ["id", "title", "by", "license", "source"].filter((k) => !v[k]);
  if (positionals.length !== 1 || missing.length) {
    console.error(`Usage: see the top of tools/music/cut.mjs. Missing: ${missing.join(", ") || "the file"}`);
    process.exit(1);
  }
  const { id, title, by, license, source, out = "packages/world/assets/music" } = v;
  const how = Object.fromEntries(
    ["count", "most", "least"].flatMap((k) => (v[k] ? [[k, Number(v[k])]] : [])),
  );
  for (const c of cut(positionals[0], { id, credit: { title, by, license, source }, out, ...how })) {
    const pace = (60 * (c.beats.length - 1)) / (c.beats.at(-1) - c.beats[0]);
    console.log(
      `${c.id}: ${c.from.toFixed(1)} to ${c.to.toFixed(1)}, ${c.seconds.toFixed(1)} s, fade ${c.fade} s,`,
      `${pace.toFixed(0)} beats a minute, ${c.hits.length} jumps, ${Math.round(c.bytes / 1024)} KB`,
    );
  }
}
