export const HEBREW: RegExp;
export function told(raw: string): string;
export function read(
  code: string,
  path: string,
): {
  texts: {
    from: number;
    to: number;
    kind: "text" | "name" | "attribute" | "page" | "words" | "way" | "divide";
    said: string;
    before?: boolean;
    after?: boolean;
    values?: string[];
  }[];
  opens: { from: number; to: number; what: string }[];
  files: { from: number; to: number; file: string }[];
};
export function readContent(json: string): { said: string; at: string; kind: "text" | "name" }[];
