import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/resort";
import { hasEnvVars } from "@/lib/utils";

/**
 * Returns the Supabase server client and the signed-in user, if any.
 * `supabase` is null when the project has no Supabase env vars yet.
 */
export async function getSession() {
  if (!hasEnvVars) {
    return { supabase: null, user: null };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { supabase, user };
}

/**
 * Returns the signed-in user and their role from `profiles`.
 * Falls back to `customer` when the profile row is missing.
 */
export async function getCurrentProfile() {
  const { supabase, user } = await getSession();

  if (!user || !supabase) {
    return {
      supabase,
      user: null,
      role: null,
      fullName: null,
      phone: null,
    };
  }

  const { data } = await supabase
    .from("profiles")
    .select("full_name, phone, role")
    .eq("id", user.id)
    .maybeSingle();

  return {
    supabase,
    user,
    role: (data?.role as Role | undefined) ?? "customer",
    fullName: (data?.full_name as string | null) ?? null,
    phone: (data?.phone as string | null) ?? null,
  };
}
