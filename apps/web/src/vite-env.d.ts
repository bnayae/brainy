/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** Where the box for suggestions sends its notes. Without it there is no box. */
  readonly VITE_NOTES_URL?: string;
  /** Where the board of wishes is. Without it there is no board. */
  readonly VITE_WISHES_URL?: string;
  /** Set only for the build that the browser tests play: it also carries the games that players don't get yet. */
  readonly VITE_WAITING_GAMES?: string;
  /** Set only for the build that the browser tests play: the search listens in the browser too. */
  readonly VITE_VOICE?: string;
}
