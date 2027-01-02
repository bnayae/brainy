/**
 * What whoever plays carries from one game to another, such as stones from the mine to the forge. One game asks for a thing,
 * and the other gives it only when it was asked for. The app keeps it on this device.
 */
export interface Carries {
  /** A game needs it from now on. */
  asks(what: string): void;
  /** Somebody asked for it, and it isn't here yet. */
  asked(what: string): boolean;
  /** It was found, and is carried. */
  gives(what: string): void;
  has(what: string): boolean;
  /** It was used, and nobody needs it any more. */
  took(what: string): void;
}
