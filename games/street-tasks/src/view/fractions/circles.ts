import { type Choice, inCircle } from "@brainy/world/town/plays";

/** What is drawn in a circle, once for each text, so that nothing is painted again that is there already. */
export function circles() {
  const all = new Map<string, NonNullable<Choice["draw"]>>();
  return (text: string) => {
    const d = all.get(text) ?? inCircle(text);
    all.set(text, d);
    return d;
  };
}
