import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import vercel from "../../vercel.json" with { type: "json" };
import { laterPlugin } from "./later";
import { licencesPlugin } from "./licences";
import { openingPlugin } from "./opening";
import { versionPlugin } from "./version";
import { waitingPlugin } from "./waiting";

// `vite preview`, which the browser tests run on, sends the same headers as the live site,
// so a header that breaks a game fails in the tests. A local Supabase is added to the allowed addresses.
const local = process.env.VITE_SUPABASE_URL;
const sent = (source: string) => {
  // Found by its address and not by its place: a rule added before it once left the page without its headers here.
  const rules = vercel.headers.filter((rule) => rule.source === source);
  if (rules.length !== 1) throw new Error(`vercel.json: one rule for ${source}, and not ${rules.length}`);
  return rules.flatMap((rule) => rule.headers);
};
const headers = Object.fromEntries(
  sent("/(.*)").map(({ key, value }) => [
    key,
    local
      ? value.replace("connect-src 'self'", `connect-src 'self' ${local} ${local.replace("http", "ws")}`)
      : value,
  ]),
);

/** The files under assets/ have a new name whenever they change, so a browser keeps them (vercel.json). The preview too. */
const keepAssets = (): Plugin => ({
  name: "keep-assets",
  configurePreviewServer({ middlewares }) {
    middlewares.use((req, res, next) => {
      if (req.url?.startsWith("/assets/"))
        for (const { key, value } of sent("/assets/(.*)")) res.setHeader(key, value);
      next();
    });
  },
});

// base "./": the same build also runs from inside the Android app.
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    licencesPlugin(),
    versionPlugin(),
    laterPlugin(),
    openingPlugin(),
    keepAssets(),
    waitingPlugin(),
  ],
  // Nothing is written into the code as data: the security headers of the site don't let it load.
  build: { target: "es2022", assetsInlineLimit: 0 },
  preview: { headers },
});
