export interface Text {
  said: string;
  kind: string;
  from?: number;
  values?: string[];
  at?: string;
}
export function bookOf(path: string): string;
export function skipped(path: string): boolean;
export function gather(files?: string[]): { path: string; code: string; texts: Text[] }[];
export function books(language: string): Record<string, Record<string, string>>;
export function write(
  language: string,
  all: Record<string, Record<string, string>>,
  sources: { path: string; texts: Text[] }[],
): void;
