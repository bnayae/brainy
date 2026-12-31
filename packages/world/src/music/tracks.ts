import type { Clip, Credit } from "./clip";
import type { Track } from "./jukebox";

// Whatever tools/music/cut.mjs puts in assets/music is played. Nothing has to be written here for a new clip.
const clips = import.meta.glob<Clip>("../../assets/music/*.json", { eager: true, import: "default" });
const files = import.meta.glob<string>("../../assets/music/*.mp3", {
  eager: true,
  import: "default",
  query: "?url",
});

export const tracks: readonly Track[] = Object.entries(clips).flatMap(([path, clip]) => {
  const file = files[path.replace(/json$/, "mp3")];
  return file ? [{ clip, file }] : [];
});

/** Everyone to thank, each piece once. Some of the licences ask for it, and all of them deserve it. */
export const credits: readonly Credit[] = [
  ...new Map(tracks.map(({ clip }) => [clip.credit.source, clip.credit])).values(),
];
