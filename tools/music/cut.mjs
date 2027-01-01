// Cuts a long piece of music into clips for the band, and writes what the band has to know about each of them.
//
//   node tools/music/cut.mjs <file> --id <short-name> --title "<title>" --by "<who made it>"
//        --license "CC BY 4.0" --source <page> [--count 3] [--most 30] [--least 18] [--out <folder>]
//        [--pace <beats a minute> --first <seconds>] [--parts <from>-<to>/<fade>,...]
//
// It finds the beats and the parts by itself. A riff can hide its beats: --pace and --first then say how fast they are
// and where one of them falls, for a piece that keeps one pace. --parts is for choosing the parts by hand.
//
// It needs ffmpeg. The whole piece stays out of the repository: only the clips go in.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { pack } from "../../packages/world/src/music/clip.ts";
import { cuts } from "../../packages/world/src/music/cut.ts";
import { hitsOf } from "../../packages/world/src/music/hits.ts";
import { listen } from "../../packages/world/src/music/listen.ts";

const RATE = 22_050;
/** All clips are equally loud, so nobody has to reach for the volume. This is in LUFS. */
const EVEN = -16;
const ffmpeg = (...args) =>
  execFileSync("ffmpeg", ["-v", "error", "-nostdin", "-y", ...args], { maxBuffer: 1e9 });

/** The sound of a file in one channel. */
export function samplesOf(file) {
  const raw = ffmpeg("-i", file, "-vn", "-ac", "1", "-ar", `${RATE}`, "-f", "f32le", "-");
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
}

/** How much louder the whole part has to be. One number for all of it, so that what is quiet stays quiet until the music bursts out. */
function louder(where) {
  const heard = spawnSync(
    "ffmpeg",
    ["-nostdin", "-hide_banner", ...where, "-af", "ebur128", "-f", "null", "-"],
    {
      encoding: "utf8",
    },
  );
  const loud = Number(heard.stderr.match(/Integrated loudness:\s+I:\s+(-?[\d.]+) LUFS/)?.[1]);
  if (!Number.isFinite(loud)) throw new Error("No loudness was found in this part");
  return EVEN - loud;
}

/** Cuts one piece into the folder. Returns the clips. */
export function cut(file, { id, credit, out, pace, first = 0, parts, ...how }) {
  mkdirSync(out, { recursive: true });
  /** The beats that are known, in a sound that begins at `from` in the piece. */
  const on = (heard, from) => {
    if (!pace) return heard;
    const beat = 60 / pace;
    const start = (((first - from) % beat) + beat) % beat;
    const many = Math.ceil((heard.seconds - start) / beat);
    return { ...heard, beats: Array.from({ length: many }, (_, i) => start + i * beat) };
  };
  return (parts ?? cuts(on(listen(samplesOf(file), RATE), 0), how)).map(({ from, to, fade }, i) => {
    const name = `${id}-${i + 1}`;
    const seconds = to - from;
    const where = ["-ss", from.toFixed(3), "-t", seconds.toFixed(3), "-i", file];
    // A sound that begins in the middle of a wave clicks, so it comes in over a few thousandths of a second.
    const filter = [
      `volume=${louder(where).toFixed(2)}dB`,
      "aresample=44100",
      "alimiter=limit=0.84:level=false",
      "afade=t=in:d=0.012",
      `afade=t=out:st=${(seconds - fade).toFixed(3)}:d=${fade}:curve=qsin`,
    ].join();
    const sound = `${out}/${name}.m4a`;
    // AAC: every phone and browser plays it, and a clip is a quarter lighter than it was as an mp3. This coder added the least noise of those tried.
    ffmpeg(
      ...where,
      "-vn",
      "-map_metadata",
      "-1",
      "-af",
      filter,
      "-c:a",
      "aac",
      "-aac_coder",
      "fast",
      "-b:a",
      "72k",
      sound,
    );
    // What is written is what is heard in the end: the clip itself is listened to, and not the piece.
    const heard = on(listen(samplesOf(sound), RATE), from);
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
    return { ...clip, from, to, fade, bytes: statSync(sound).size };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const text = { type: "string" };
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: Object.fromEntries(
      [
        "id",
        "title",
        "by",
        "license",
        "source",
        "count",
        "most",
        "least",
        "out",
        "pace",
        "first",
        "parts",
      ].map((k) => [k, text]),
    ),
  });
  const missing = ["id", "title", "by", "license", "source"].filter((k) => !v[k]);
  if (positionals.length !== 1 || missing.length) {
    console.error(`Usage: see the top of tools/music/cut.mjs. Missing: ${missing.join(", ") || "the file"}`);
    process.exit(1);
  }
  const { id, title, by, license, source, out = "packages/world/assets/music" } = v;
  const how = Object.fromEntries(
    ["count", "most", "least", "pace", "first"].flatMap((k) => (v[k] ? [[k, Number(v[k])]] : [])),
  );
  if (v.parts)
    how.parts = v.parts.split(",").map((part) => {
      const [from, to, fade] = part.split(/[-/]/).map(Number);
      if (!(to > from && to - from <= 30.05 && fade > 0))
        throw new Error(`Not a part of up to 30 seconds: ${part}`);
      return { from, to, fade };
    });
  const made = cut(positionals[0], { id, credit: { title, by, license, source }, out, ...how });
  // Written the way the check wants every file to be.
  execFileSync("npx", ["biome", "format", "--write", out]);
  for (const c of made) {
    const pace = (60 * (c.beats.length - 1)) / (c.beats.at(-1) - c.beats[0]);
    console.log(
      `${c.id}: ${c.from.toFixed(1)} to ${c.to.toFixed(1)}, ${c.seconds.toFixed(1)} s, fade ${c.fade} s,`,
      `${pace.toFixed(0)} beats a minute, ${c.hits.length} jumps, ${Math.round(c.bytes / 1024)} KB`,
    );
  }
}
