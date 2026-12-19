import { SUPABASE_KEY, SUPABASE_URL } from "./supabase-config";

export type UsageKind = "story" | "curious" | "ask";

function headers(token: string) {
  return { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

/** Checks that the person is signed in. Throws a friendly error if not. */
export async function verifyUser(token: string | null | undefined): Promise<void> {
  if (!token) throw new Error("Please sign in to continue.");
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: headers(token) }).catch(() => null);
  if (!res) throw new Error("Could not check your account. Please try again.");
  if (res.status === 401 || res.status === 403) throw new Error("Your session expired. Please sign in again.");
  if (!res.ok) throw new Error("Could not check your account. Please try again.");
}

/** Counts one use against today's limit for this person. Throws a friendly error when the limit is reached. */
export async function consumeUsage(token: string | null | undefined, kind: UsageKind): Promise<void> {
  if (!token) throw new Error("Please sign in to continue.");
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/consume_usage`, {
    method: "POST",
    headers: headers(token),
    body: JSON.stringify({ p_kind: kind }),
  }).catch(() => null);
  if (!res) throw new Error("Could not check your account. Please try again.");
  if (res.status === 401 || res.status === 403) throw new Error("Your session expired. Please sign in again.");
  if (!res.ok) throw new Error("Could not check your account. Please try again.");

  const result = (await res.json().catch(() => null)) as { allowed?: boolean; limit?: number } | null;
  if (result?.allowed) return;

  const limit = result?.limit ?? 0;
  if (kind === "curious") {
    throw new Error(`You've used your ${limit} "I am curious" stories for today. They come back tomorrow. Premium will give you more.`);
  }
  if (kind === "ask") {
    throw new Error(`You've used your ${limit} questions for today. They come back tomorrow. Premium will give you more.`);
  }
  throw new Error(`You've reached today's limit of ${limit} stories. It resets tomorrow.`);
}
