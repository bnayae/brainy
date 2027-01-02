import type { Plugin } from "vite";

/** What waits for an owner isn't in the build that players get, nor are its files. Only the browser tests ask for it. */
export const waitingPlugin = (): Plugin => ({
  name: "waiting",
  enforce: "pre",
  load(id) {
    if (process.env.VITE_WAITING_GAMES) return null;
    // A picture goes out also when nothing uses it, so the paintings of the journey are left out by their folder.
    if (/\/assets\/town\/journey\//.test(id)) return 'export default "";';
    if (!/\/town\/words\/waiting\.ts$/.test(id)) return null;
    return "export const models = {}; export const voices = {};";
  },
});
