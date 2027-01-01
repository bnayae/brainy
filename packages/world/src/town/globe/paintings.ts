import { quiet } from "../../ahead";
import { allHere, bring, isHere } from "../../later";

/**
 * The paintings of the countries. In the Android app they are a part of their own, that comes to the phone when someone
 * comes to a street with a globe (apps/web/later.json). Until they are here a country rises with only its own colours,
 * and nobody waits. In a browser each country is a request away.
 */
export class Paintings {
  /** Here, on their way, or kept away because there is no net. */
  state: "here" | "coming" | "away" = allHere() ? "here" : "coming";
  readonly #come: () => void;
  readonly #signal: AbortSignal;
  #trying = false;

  /** `come`: they are here now, or there is a net again, so that what is missing may be asked for. */
  constructor(signal: AbortSignal, come: () => void) {
    this.#signal = signal;
    this.#come = come;
    addEventListener("online", () => void this.#get(), { signal });
    if (this.state !== "here") void this.#get();
  }
  async #get() {
    if (this.#trying) return;
    if (this.state !== "here") {
      this.#trying = true;
      this.state = "coming";
      try {
        if (!(await isHere("countries"))) {
          // First the street itself gets all there is.
          await quiet(() => !this.#signal.aborted);
          if (!this.#signal.aborted) await bring("countries");
        }
        this.state = "here";
      } catch {
        this.state = "away";
      }
      this.#trying = false;
      if (this.state !== "here") return;
    }
    if (!this.#signal.aborted) this.#come();
  }
  /** Someone wants one now. What didn't come may come this time. */
  again() {
    if (this.state === "away") void this.#get();
  }
}
