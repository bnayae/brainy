/** What one of the two says: from when to when, in seconds, who it is, and the words. */
export type Line = [from: number, to: number, who: "asks" | "tells", words: string];
/** An explanation: it is read, and whoever wants to listens to a conversation about it. */
export interface Explanation {
  name: string;
  /** As it is typed: Fe2O3. */
  formula?: string;
  text: string;
  /** How long the conversation is. */
  seconds: number;
  lines: Line[];
}
/** The words that are said at a moment. In the breath between two they stay, so nothing flickers. */
export const lineAt = (lines: readonly Line[], at: number): Line | undefined =>
  lines.findLast(([from]) => from <= at) ?? lines[0];
