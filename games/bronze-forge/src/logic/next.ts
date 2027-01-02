import type { Session } from "./session";

/**
 * The one thing to do now, at the bench. There is always exactly one, so nobody stands there and wonders (next.test.ts).
 * where: out of where metal comes. closer: on to the stone. stone: on to the opening. lift: down, or back to the work.
 * ore: what was brought goes into the fire. build: on to the order that waited. pick: which bar it is. known: on from it. guess: which plate bends more. peek: into both. work: on to the parts. copper, tin: how much of it. change: the last try didn't hold, so the same again
 * won't either. pour, strike. why: on to the reason. again: back to the parts. question, sum: on in a test. reason: which
 * one it is. fly: the plate goes to the giant. order: the next one. watch: something is being shown, and goes on by itself.
 * card, over: a page of its own has it.
 */
export type Step =
  | "where"
  | "closer"
  | "stone"
  | "lift"
  | "ore"
  | "build"
  | "pick"
  | "known"
  | "guess"
  | "peek"
  | "work"
  | "copper"
  | "tin"
  | "change"
  | "pour"
  | "strike"
  | "why"
  | "again"
  | "question"
  | "sum"
  | "reason"
  | "fly"
  | "order"
  | "watch"
  | "card"
  | "over";

export function stepOf(session: Session): Step {
  const { phase, know, mix, test, verdict, tried, struck, card, trial, origin } = session.state;
  switch (phase) {
    case "origin":
      if (origin?.at === "where") return origin.right ? "closer" : "where";
      if (origin?.at === "tin") return origin.right ? "build" : "where";
      return origin && origin.at !== "melts"
        ? ({ stone: "stone", open: "lift", ore: "ore" } as const)[origin.at]
        : "watch";
    case "know":
      return know.right ? "known" : "pick";
    case "trial":
      return ({ guess: "guess", load: "watch", seen: "peek", look: "work" } as const)[trial.at];
    case "mix":
      if (!session.given.includes("copper") && !mix.copper) return "copper";
      if (!session.given.includes("tin") && !mix.tin) return "tin";
      if (tried && tried.mix.copper === mix.copper && tried.mix.tin === mix.tin) return "change";
      return "pour";
    case "strike":
      return struck ? "watch" : "strike";
    case "told":
      if (test) return test.all.length < test.count ? "question" : "sum";
      return verdict?.right ? "why" : "again";
    case "why":
      return session.understood ? "fly" : "reason";
    case "done":
      return card ? "card" : "order";
    case "over":
      return "over";
    default:
      return "watch";
  }
}

/** What waits at the bench for whoever walks around. fresh: nothing was begun. whole: the giant is. asks: where metal comes from. ore: stones were brought. */
export type Waits = "asks" | "ore" | "test" | "held" | "missed" | "begun" | "placed" | "whole" | "fresh";

/** `made` is how many plates there were when this visit began. */
export function waitsOf(session: Session, made: number): Waits {
  const { phase, verdict, test, tried, know, order } = session.state;
  if (test) return "test";
  if (phase === "told" || phase === "why") return verdict?.right ? "held" : "missed";
  if (tried) return "missed";
  if (session.begun || (order.know && (know.at > 0 || know.right || phase === "mix"))) return "begun";
  const { asks } = session;
  if (asks) return asks === "ore" ? "ore" : "asks";
  if (session.whole) return "whole";
  return session.state.made > made ? "placed" : "fresh";
}
