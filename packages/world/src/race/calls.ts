import calls from "../../assets/race/voices.json" with { type: "json" };
import { bytes } from "../street/load";

/** Who calls the words of the race, and where each word is in the recording: from, to, in bytes, and how long, in seconds. */
export { calls };
/** All of them together, one behind the other. */
export const callsFile = new URL("../../assets/race/voices.mp3", import.meta.url).href;
/** The recording, also when it came ahead. */
export const callsNow = (signal: AbortSignal) => bytes(callsFile, undefined, signal);
