// What the reviewer said. It is kept in this browser at once, and sent to our table a moment later. Nothing can be read back from the table with what is in this page.
// The second round: a memory of its own in the browser, and "r2-" before every item in the table, so that the first round stays as it was.
const KEY = "byebored-pronunciation-2", ROUND = "r2-", URL_ = "https://ygwegkorkpltumqgoryn.supabase.co/rest/v1/rpc/pronunciation_review_save", PUBLIC = "sb_publishable_QOS2zghOeEt1Gk_gijepgw_WjSOkbrb";
const fresh = () => ({ reviewer: crypto.randomUUID(), name: "", items: {}, dirty: [] });
let box; try { box = JSON.parse(localStorage.getItem(KEY)) ?? fresh(); } catch { box = fresh(); }
let state = box.dirty.length ? "kept" : "", timer = 0, busy = false; const heard = new Set();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(box)); } catch { /* a private window: it is still sent */ } };
const tell = (s) => { state = s; for (const f of heard) f(s); };
export const onState = (f) => { heard.add(f); f(state); };
export const get = (id) => box.items[id] ?? {};
export const said = (id) => { const o = get(id); return !!(Object.keys(o.verdict ?? {}).length || o.parts?.length || o.marks?.length || o.flags?.length || o.note?.trim()); };
export const name = (v) => { if (v === undefined) return box.name; box.name = v.slice(0, 60); keep(); for (const id of Object.keys(box.items)) if (!box.dirty.includes(id)) box.dirty.push(id); later(2500); };
/** Changes a part of what was said about one item. */
export function put(id, part) { box.items[id] = { ...get(id), ...part }; if (!box.dirty.includes(id)) box.dirty.push(id); keep(); tell("saving"); later(900); }
function later(ms) { clearTimeout(timer); timer = setTimeout(send, ms); }
async function send() {
  if (busy) return later(600); if (!box.dirty.length) return; busy = true; let bad = false;
  for (const id of [...box.dirty]) { box.dirty = box.dirty.filter((x) => x !== id); if (!(await one(id))) { if (!box.dirty.includes(id)) box.dirty.push(id); bad = true; break; } }
  busy = false; keep(); if (bad) { tell("kept"); later(15000); } else if (box.dirty.length) later(300); else tell("saved");
}
async function one(id, keepalive = false) {
  const body = JSON.stringify({ p_reviewer: box.reviewer, p_item: ROUND + id, p_name: box.name || null, p_body: { ...get(id), round: 2, lang: document.documentElement.lang } });
  try { const r = await fetch(URL_, { method: "POST", keepalive, headers: { apikey: PUBLIC, "content-type": "application/json" }, body }); return r.ok; } catch { return false; }
}
addEventListener("online", () => later(200)); addEventListener("pagehide", () => { for (const id of box.dirty.slice(0, 5)) one(id, true); });
document.addEventListener("visibilitychange", () => { if (document.hidden && box.dirty.length) { clearTimeout(timer); send(); } });
if (box.dirty.length) later(1500);
export const all = () => JSON.stringify({ name: box.name, reviewer: box.reviewer, round: 2, items: Object.fromEntries(Object.entries(box.items).filter(([id]) => said(id))) }, null, 1);
