import type { Clip } from "./clip";
import type { Track } from "./jukebox";

// Whatever tools/music/cut.mjs puts in assets/music is played. Nothing has to be written here for a new clip.
// Only the names are in the game: a clip is loaded when its turn comes, so more music makes nothing slower.
const clips = import.meta.glob<Clip>("../../assets/music/*.json", { import: "default" });
const files = import.meta.glob<string>("../../assets/music/*.m4a", {
  eager: true,
  import: "default",
  query: "?url",
});

export const tracks: readonly Track[] = Object.entries(clips).flatMap(([path, clip]) => {
  const file = files[path.replace(/json$/, "m4a")];
  return file ? [{ id: path.slice(path.lastIndexOf("/") + 1, -5), clip, file }] : [];
});
