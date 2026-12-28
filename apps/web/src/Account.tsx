import { Button, Frame } from "@brainy/ui";
import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { need } from "./backend";

/** Google refuses to sign in inside an app's web view, so in the Android app this waits for its own spec. */
const inApp = "Capacitor" in window;

export function Account({ onBack }: { onBack: () => void }) {
  const [user, setUser] = useState<User | null>(null);
  const [nickname, setNickname] = useState("");
  const [sure, setSure] = useState(false);
  const [problem, setProblem] = useState("");
  const db = need();

  useEffect(() => {
    db.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data } = db.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, [db]);
  useEffect(() => {
    if (user) db.rpc("my_nickname").then(({ data }) => setNickname(String(data ?? "")));
  }, [db, user]);

  const google = async () => {
    const { error } = await db.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}${location.pathname}` },
    });
    if (error) setProblem("הכניסה לא הצליחה. אפשר לנסות שוב.");
  };
  const rename = async () => {
    const { data, error } = await db.rpc("new_nickname");
    if (error) setProblem("השם לא הוחלף. אפשר לנסות שוב.");
    else setNickname(String(data));
  };
  const remove = async () => {
    const { error } = await db.rpc("delete_my_account");
    if (error) return setProblem("המחיקה לא הצליחה. אפשר לנסות שוב.");
    await db.auth.signOut({ scope: "local" });
    setSure(false);
  };

  return (
    <Frame title="החשבון שלי" onBack={onBack}>
      {(!user || user.is_anonymous) && (
        <>
          <p>אפשר לשחק בלי חשבון. חשבון שומר את התוצאות גם במכשיר אחר, והוא מיועד למבוגרים ולמורים.</p>
          {inApp ? (
            <p>הכניסה עם Google זמינה כרגע באתר.</p>
          ) : (
            <Button onClick={google}>כניסה עם Google</Button>
          )}
        </>
      )}
      {user && (
        <>
          <p>
            השם שלך במשחקים: <strong data-testid="nickname">{nickname}</strong>
          </p>
          <div className="b-row">
            <Button look="quiet" onClick={rename}>
              שם אחר
            </Button>
            {!user.is_anonymous && (
              <Button look="quiet" onClick={() => db.auth.signOut({ scope: "local" })}>
                יציאה
              </Button>
            )}
            <Button look="quiet" onClick={() => setSure(true)}>
              מחיקת החשבון
            </Button>
          </div>
          {sure && (
            <div className="b-stack" role="alertdialog" aria-label="מחיקת החשבון">
              <p>החשבון וכל התוצאות יימחקו, ואי אפשר לשחזר אותם.</p>
              <div className="b-row">
                <Button onClick={remove}>למחוק הכול</Button>
                <Button look="quiet" onClick={() => setSure(false)}>
                  להשאיר
                </Button>
              </div>
            </div>
          )}
        </>
      )}
      {problem && <p role="alert">{problem}</p>}
    </Frame>
  );
}
