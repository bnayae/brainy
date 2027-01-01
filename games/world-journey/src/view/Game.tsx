import type { GameProps } from "@brainy/game-sdk";
import type { Plan } from "../logic";

/** Holds the place of the view until an owner approves the drawings. Nobody reaches it from the app. */
export default function WorldJourney({ content }: GameProps<Plan>) {
  return <h2>{content.title}</h2>;
}
