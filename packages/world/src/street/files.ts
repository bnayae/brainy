import type { Files } from "../ahead";
import { lookOf } from "./looks";

export const gateFiles = {
  model: new URL("../../assets/gate.bin", import.meta.url).href,
  shadow: new URL("../../assets/gate-shadow.webp", import.meta.url).href,
};
/** What the street with its gate is made of, without whoever runs in it. */
export function streetFiles(id: string): Files {
  const look = lookOf(id);
  const { files } = look.place(new AbortController().signal);
  return [...files, gateFiles.model, gateFiles.shadow, look.gateMap];
}
