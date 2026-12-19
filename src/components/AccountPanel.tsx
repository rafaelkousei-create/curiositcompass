import { LogOut } from "lucide-react";
import { useEffect, useState } from "react";

import { getSupabase } from "@/lib/supabase";

type Usage = {
  plan: string;
  used: Record<string, number>;
  limits: Record<string, number>;
};

/** Account block for the menu: who is signed in, the plan, today's usage, and sign out. */
export function AccountPanel({ open, email, onSignOut }: { open: boolean; email: string; onSignOut: () => void }) {
  const [usage, setUsage] = useState<Usage | null>(null);

  useEffect(() => {
    if (!open) return;
    const supabase = getSupabase();
    if (!supabase) return;
    let active = true;
    supabase.rpc("my_usage").then(({ data, error }) => {
      if (active && !error && data) setUsage(data as unknown as Usage);
    });
    return () => {
      active = false;
    };
  }, [open]);

  const premium = usage?.plan === "premium";
  const row = (label: string, kind: string) => (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">
        {usage ? `${usage.used[kind] ?? 0} of ${usage.limits[kind] ?? 0}` : "…"}
      </span>
    </div>
  );

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Account</p>
      <div className="space-y-2 rounded-md border border-border p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-sm">{email}</span>
          <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs font-medium">
            {usage ? (premium ? "Premium" : "Free") : "…"}
          </span>
        </div>
        {row("“I am curious” today", "curious")}
        {row("Questions today", "ask")}
        {!premium ? (
          <p className="text-xs text-muted-foreground">
            Premium is coming soon: more stories and questions, and no ads.
          </p>
        ) : null}
        <button
          type="button"
          onClick={onSignOut}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-border px-3 text-sm font-medium"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );
}
