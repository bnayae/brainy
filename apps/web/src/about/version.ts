import built from "virtual:version";
import { useEffect, useState } from "react";

/** The side of the Android app. In a browser there is none: whoever opens the site has the newest version. */
interface Phone {
  App?: { getInfo(): Promise<{ version: string; build: string }> };
  Updates?: {
    /** Whether Google Play has a newer version for whoever plays here, also when it is only for testers. */
    newer(): Promise<{ newer: boolean }>;
    /** Opens the page of the app in Google Play. */
    open(): Promise<void>;
  };
}
const phone = () => (window as { Capacitor?: { Plugins?: Phone } }).Capacitor?.Plugins;

export interface Version {
  /** As it is written in Google Play, and so is the number of the build. */
  name: string;
  build?: string;
  /** Goes to Google Play. It is here only while a newer version waits there. */
  update?: () => void;
}

/** What is installed here. Without the net or an answer from Google Play, only the number is known. */
export function useVersion(): Version {
  const [version, setVersion] = useState<Version>({ name: built });
  useEffect(() => {
    let here = true;
    const { App, Updates } = phone() ?? {};
    const learn = (more: Partial<Version>) => here && setVersion((v) => ({ ...v, ...more }));
    App?.getInfo().then(
      (i) => learn({ name: i.version, build: i.build }),
      () => {},
    );
    const look = () =>
      Updates?.newer().then(
        ({ newer }) => learn({ update: newer ? () => void Updates.open().catch(() => {}) : undefined }),
        () => {},
      );
    look();
    // Whoever comes back from Google Play without updating, or after a while, gets a fresh answer.
    const back = () => document.visibilityState === "visible" && look();
    document.addEventListener("visibilitychange", back);
    return () => {
      here = false;
      document.removeEventListener("visibilitychange", back);
    };
  }, []);
  return version;
}
