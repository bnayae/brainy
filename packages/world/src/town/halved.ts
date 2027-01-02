/** The same words in two lines that are about as long. */
export const halved = (text: string): string[] => {
  const words = text.split(" ");
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  const long = (lines: string[]) => Math.max(...lines.map((l) => l.length));
  return cuts.sort((a, b) => long(a) - long(b))[0] ?? [text];
};
