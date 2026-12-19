import type { Session } from "@supabase/supabase-js";
import { Compass, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { getSupabase } from "@/lib/supabase";

export type Account = {
  token: string;
  email: string;
  signOut: () => void;
};

type State = { status: "loading" } | { status: "out" } | { status: "in"; session: Session };

/** Shows the sign-in screen until the person is signed in, then shows the app. */
export function AuthGate({ children }: { children: (account: Account) => ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setState({ status: "out" });
      return;
    }
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setState(data.session ? { status: "in", session: data.session } : { status: "out" });
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setState(session ? { status: "in", session } : { status: "out" });
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  if (state.status === "loading") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  if (state.status === "out") return <SignIn />;

  const { session } = state;
  return (
    <>
      {children({
        token: session.access_token,
        email: session.user.email ?? "",
        signOut: () => {
          void getSupabase()?.auth.signOut();
        },
      })}
    </>
  );
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const supabase = getSupabase();
    const address = email.trim();
    if (!supabase || !address) return;
    setSending(true);
    setError(null);
    const { error: failure } = await supabase.auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: window.location.origin },
    });
    setSending(false);
    if (failure) {
      setError(
        /rate limit/i.test(failure.message)
          ? "Too many emails were sent. Please wait a few minutes and try again."
          : failure.message,
      );
      return;
    }
    setSent(true);
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 text-foreground">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2 text-center">
          <Compass className="mx-auto h-10 w-10 text-primary" />
          <h1 className="text-2xl font-semibold">Curiosity Compass</h1>
          <p className="text-sm text-muted-foreground">
            Stories about the places around you, read aloud as you travel.
          </p>
        </div>

        {sent ? (
          <div className="space-y-3 rounded-md border border-border p-4 text-center">
            <p className="font-medium">Check your email</p>
            <p className="text-sm text-muted-foreground">
              We sent a sign-in link to {email.trim()}. Open it on this phone. If you can't see it, look in your spam
              folder.
            </p>
            <button
              type="button"
              onClick={() => setSent(false)}
              className="min-h-11 text-sm text-primary underline underline-offset-4"
            >
              Use a different email
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <label className="block space-y-1 text-sm font-medium">
              Your email
              <input
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="block h-11 w-full rounded-md border border-border bg-background px-3 text-base font-normal"
              />
            </label>
            <button
              type="submit"
              disabled={sending}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 font-medium text-primary-foreground disabled:opacity-60"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Email me a sign-in link
            </button>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <p className="text-center text-xs text-muted-foreground">
              No password needed. New here? The same link creates your account.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
