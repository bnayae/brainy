import { Button, Frame, Message } from "@brainy/ui";
import { Component, type ReactNode, useEffect, useState } from "react";

/** Opens the app again at an address. What one reached is kept on this device, so nothing is lost. */
const open = (at: string) => {
  location.hash = at;
  location.reload();
};

/**
 * Something that a screen needs didn't come. In a browser every file is a request away: the net may stop for a moment,
 * and a new version takes the files of the one before it, also from whoever is in the middle of it.
 */
export function Stuck({ again = open }: { again?: (at: string) => void }) {
  const [net, setNet] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => again(location.hash);
    const off = () => setNet(false);
    addEventListener("online", on);
    addEventListener("offline", off);
    return () => {
      removeEventListener("online", on);
      removeEventListener("offline", off);
    };
  }, [again]);
  return (
    <Frame title="Byebored">
      <Message
        name="המקום לא הגיע"
        title="המקום הזה עוד לא הגיע"
        text={net ? "לוחצים, וממשיכים מכאן." : "אין עכשיו אינטרנט. כשהוא חוזר, ממשיכים מכאן לבד."}
        actions={
          net && (
            <>
              <Button onClick={() => again(location.hash)}>לנסות שוב</Button>
              <Button look="quiet" onClick={() => again("#/")}>
                לכיכר
              </Button>
            </>
          )
        }
      />
    </Frame>
  );
}

/** Nobody is left in front of an empty screen. */
export class Whole extends Component<{ children: ReactNode }, { broke: boolean }> {
  override state = { broke: false };
  static getDerivedStateFromError = () => ({ broke: true });
  override componentDidCatch(why: unknown) {
    console.warn("The screen can't be shown:", why);
  }
  override render() {
    return this.state.broke ? <Stuck /> : this.props.children;
  }
}
