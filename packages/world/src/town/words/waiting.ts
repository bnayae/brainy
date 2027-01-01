/**
 * The files of the stations that wait for an owner (`WAITING` in `open.ts`). `waitingPlugin` in `apps/web/waiting.ts`
 * leaves all of this out of the build that players get. Once a station is approved its lines move to `models.ts` and
 * `voice.ts`.
 */
export const models: Record<string, readonly [shapes: string, painting: string]> = {
  before: [
    new URL("../../../assets/words/before.bin", import.meta.url).href,
    new URL("../../../assets/words/before.avif", import.meta.url).href,
  ],
  soon: [
    new URL("../../../assets/words/soon.bin", import.meta.url).href,
    new URL("../../../assets/words/soon.avif", import.meta.url).href,
  ],
  thrice: [
    new URL("../../../assets/words/thrice.bin", import.meta.url).href,
    new URL("../../../assets/words/thrice.avif", import.meta.url).href,
  ],
  past: [
    new URL("../../../assets/words/past.bin", import.meta.url).href,
    new URL("../../../assets/words/past.avif", import.meta.url).href,
  ],
};
export const voices: Record<string, string> = {
  "en-before": new URL("../../../assets/words/voice-en-before.mp3", import.meta.url).href,
  "en-soon": new URL("../../../assets/words/voice-en-soon.mp3", import.meta.url).href,
  "en-thrice": new URL("../../../assets/words/voice-en-thrice.mp3", import.meta.url).href,
  "en-bell": new URL("../../../assets/words/voice-en-bell.mp3", import.meta.url).href,
  "en-done": new URL("../../../assets/words/voice-en-done.mp3", import.meta.url).href,
};
