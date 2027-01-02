/**
 * The files of the stations that wait for an owner (`WAITING` in `open.ts`). `waitingPlugin` in `apps/web/waiting.ts`
 * leaves all of this out of the build that players get. Once a station is approved its lines move to `models.ts` and
 * `voice.ts`.
 */
export const models: Record<string, readonly [shapes: string, painting: string]> = {};
export const voices: Record<string, string> = {};
