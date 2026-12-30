/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** Set only for the build that the browser tests play: it also carries the games that players don't get yet. */
  readonly VITE_WAITING_GAMES?: string;
}
