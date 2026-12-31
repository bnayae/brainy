import { placeById } from "./places";

const asked = new Set<string>();
/**
 * Brings the files of a place into the browser's own store while the player is still on the way there, so that it opens
 * sooner. One file at a time and last in line, so that what is on the screen isn't held up. Nothing of it is unpacked or
 * goes to the graphics chip, and whoever saves data gets nothing ahead.
 */
export async function fetchAhead(id: string): Promise<void> {
  const place = placeById(id);
  const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  if (!place || saves || asked.has(id)) return;
  asked.add(id);
  try {
    for (const url of [place.file, ...Object.values(place.pictures)])
      await (await fetch(url, { priority: "low" })).arrayBuffer();
  } catch {
    // Without a network it is asked for again when the player goes in.
    asked.delete(id);
  }
}
