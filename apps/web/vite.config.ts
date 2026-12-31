import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import vercel from "../../vercel.json" with { type: "json" };
import { licencesPlugin } from "./licences";

// `vite preview`, which the browser tests run on, sends the same headers as the live site,
// so a header that breaks a game fails in the tests. A local Supabase is added to the allowed addresses.
const local = process.env.VITE_SUPABASE_URL;
const headers = Object.fromEntries(
  vercel.headers[0]?.headers.map(({ key, value }) => [
    key,
    local
      ? value.replace("connect-src 'self'", `connect-src 'self' ${local} ${local.replace("http", "ws")}`)
      : value,
  ]) ?? [],
);

/** The files under assets/ have a new name whenever they change, so a browser keeps them (vercel.json). The preview too. */
const keepAssets = (): Plugin => ({
  name: "keep-assets",
  configurePreviewServer({ middlewares }) {
    const [, rule] = vercel.headers;
    middlewares.use((req, res, next) => {
      if (req.url?.startsWith("/assets/"))
        for (const { key, value } of rule?.headers ?? []) res.setHeader(key, value);
      next();
    });
  },
});
/**
 * Every place in the world is drawn by the same engine, and the page asks for it at once. Otherwise the phone would find
 * out about it only after the first file was read, and wait another time.
 */
const engineFirst = (): Plugin => ({
  name: "engine-first",
  transformIndexHtml: {
    order: "post",
    handler(_, { bundle }) {
      if (!bundle) return;
      const engine = Object.values(bundle).find(
        (c) => c.type === "chunk" && c.moduleIds.some((id) => /node_modules\/three\//.test(id)),
      );
      if (!engine) throw new Error("The engine isn't in a file of its own any more");
      return [
        {
          tag: "link",
          attrs: { rel: "modulepreload", crossorigin: true, href: `./${engine.fileName}` },
          injectTo: "head",
        },
      ];
    },
  },
});

// base "./": the same build also runs from inside the Android app.
export default defineConfig({
  base: "./",
  plugins: [react(), licencesPlugin(), engineFirst(), keepAssets()],
  // Nothing is written into the code as data: the security headers of the site don't let it load.
  build: { target: "es2022", assetsInlineLimit: 0 },
  preview: { headers },
});
