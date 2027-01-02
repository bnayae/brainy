/** A heart for a wish, or one taken back. Nothing else can be said to the board. */
export interface Heart {
  wish: number;
  sender: string;
  wants: boolean;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function heart(sent: unknown): Heart | undefined {
  if (!sent || typeof sent !== "object") return;
  const { wish, sender, wants } = sent as Partial<Record<keyof Heart, unknown>>;
  if (typeof wish !== "number" || !Number.isSafeInteger(wish) || wish < 1) return;
  if (typeof sender !== "string" || !UUID.test(sender) || typeof wants !== "boolean") return;
  return { wish, sender, wants };
}
