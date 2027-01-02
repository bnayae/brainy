import { clean, isMail } from "./clean.ts";

/** What the app sends, and the shape that a row of brainy_private.notes has. */
export interface Note {
  id: string;
  source: "app" | "expert";
  kind: string;
  about: Record<string, string | number>;
  words?: string;
  email?: string;
  build?: string;
  sender: string;
  /** A small picture as a data address. */
  picture?: string;
}
export interface Row extends Omit<Note, "picture"> {
  type?: string;
  body?: Uint8Array;
}

/** The most that may come in, picture included. */
export const MOST = 140_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const KINDS = ["broken", "unclear", "idea", "liked"];
/** Half a letter and a zero byte can't be kept in the database, and a note that can't be kept would be sent again and again. */
const text = (it: unknown, most: number) =>
  typeof it === "string"
    ? it
        .replaceAll("\0", "")
        .trim()
        .slice(0, most)
        .replace(/\p{Surrogate}/gu, "") || undefined
    : undefined;

/** The first bytes say what a file really is. */
function picture(data: unknown): { type: string; body: Uint8Array } | undefined {
  const [, type, code] =
    (typeof data === "string" && /^data:(image\/(?:webp|jpeg));base64,([A-Za-z0-9+/]+={0,2})$/.exec(data)) ||
    [];
  if (!type || !code || code.length % 4) return;
  const body = Uint8Array.from(atob(code), (c) => c.charCodeAt(0));
  const starts = (...bytes: number[]) => bytes.every((b, i) => body[i] === b);
  const real =
    type === "image/jpeg" ? starts(0xff, 0xd8, 0xff) : starts(0x52, 0x49, 0x46, 0x46) && body[8] === 0x57;
  return real && body.length >= 100 && body.length <= 90_000 ? { type, body } : undefined;
}

/** A note as it is kept, or nothing when this isn't one. What people wrote is only kept here, and never does anything. */
export function check(sent: unknown): Row | undefined {
  if (!sent || typeof sent !== "object") return;
  const it = sent as Partial<Record<keyof Note, unknown>>;
  const { id, source, kind, sender } = it;
  if (typeof id !== "string" || !UUID.test(id) || typeof sender !== "string" || !UUID.test(sender)) return;
  if (source !== "app" && source !== "expert") return;
  if (typeof kind !== "string" || !/^[a-z]{2,20}$/.test(kind) || (source === "app" && !KINDS.includes(kind)))
    return;
  const about: Row["about"] = {};
  if (it.about && typeof it.about === "object" && !Array.isArray(it.about))
    for (const [key, value] of Object.entries(it.about).slice(0, 12)) {
      if (!/^[a-z]{1,20}$/.test(key)) continue;
      if (typeof value === "number" && Number.isFinite(value)) about[key] = value;
      else if (text(value, 200)) about[key] = text(value, 200) as string;
    }
  const words = text(it.words, source === "app" ? 500 : 2000);
  const email = text(it.email, 254);
  return {
    id,
    source,
    kind,
    sender,
    about: JSON.stringify(about).length <= 1900 ? about : {},
    words: words && clean(words).words,
    email: email && isMail(email) ? email : undefined,
    build: text(it.build, 120),
    ...picture(it.picture),
  };
}
