import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { ReservationForm, type RoomTypeOption } from "@/components/reservation-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentProfile } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ReservePage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string; check_in?: string }>;
}) {
  const { supabase, user, fullName } = await getCurrentProfile();

  if (!supabase) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Supabase is not connected</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Add `NEXT_PUBLIC_SUPABASE_URL` and
            `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to `.env.local`, then run
            `supabase-schema.sql` in your Supabase project.
          </CardContent>
        </Card>
      </main>
    );
  }

  if (!user) {
    redirect("/auth/login");
  }

  const { room, check_in: checkIn } = await searchParams;

  const { data, error } = await supabase
    .from("room_types")
    .select("id,name,base_price,base_capacity,max_capacity,quantity")
    .eq("is_active", true)
    .order("base_price", { ascending: true });

  const rooms = (error ? [] : (data ?? [])) as RoomTypeOption[];

  return (
    <main className="min-h-screen bg-background">
      <nav className="w-full border-b border-border/60 bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 text-sm">
          <Link href="/" className="font-semibold tracking-tight">
            KnT Resort
          </Link>
          <div className="flex items-center gap-3">
            <ThemeSwitcher />
            <AuthButton />
          </div>
        </div>
      </nav>

      <section className="mx-auto grid w-full max-w-5xl gap-8 px-5 py-12 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Reservation
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">
            Book your stay
          </h1>
          <p className="mt-3 max-w-lg text-muted-foreground">
            Signed in as {fullName || user.email}. Choose a room type and dates.
            The admin team confirms your request and holds the room.
          </p>

          <div className="mt-8 rounded-2xl border border-border/60 bg-card p-6 shadow-sm">
            {rooms.length ? (
              <ReservationForm
                rooms={rooms}
                defaultRoomId={room}
                defaultCheckIn={checkIn}
              />
            ) : (
              <div className="text-sm text-muted-foreground">
                No room types are available yet. Run `supabase-schema.sql` in
                Supabase to add the default rooms.
              </div>
            )}
          </div>
        </div>

        <Card className="h-fit border-border/60">
          <CardHeader>
            <CardTitle className="text-xl">How booking works</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <div className="rounded-xl bg-secondary p-4">
              1. You send a request. The status starts as pending.
            </div>
            <div className="rounded-xl bg-secondary p-4">
              2. An admin confirms the stay. The room is then held for you.
            </div>
            <div className="rounded-xl bg-secondary p-4">
              3. You pay at the resort. No online payment gateway is connected.
            </div>
            <div className="rounded-xl bg-secondary p-4">
              You can cancel a pending or confirmed booking from your dashboard.
            </div>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
