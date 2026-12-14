import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import {
  ReservationForm,
  type RoomTypeOption,
} from "@/components/reservation-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentProfile } from "@/lib/auth";
import { fetchRoomTypes } from "@/lib/rooms";
import { parseISODate } from "@/lib/resort";

export const dynamic = "force-dynamic";

export default async function ReservePage({
  searchParams,
}: {
  searchParams: Promise<{
    room?: string;
    check_in?: string;
    check_out?: string;
    guests?: string;
  }>;
}) {
  const { supabase, user, fullName } = await getCurrentProfile();

  if (!supabase || !user) {
    redirect("/auth/login");
  }

  const {
    room,
    check_in: checkIn,
    check_out: checkOut,
    guests,
  } = await searchParams;

  const { rooms: roomRecords, error } = await fetchRoomTypes(supabase);
  const rooms = (error ? [] : roomRecords) as RoomTypeOption[];
  const parsedGuests = Number(guests);

  return (
    <main className="min-h-screen bg-background">
      <nav className="w-full border-b border-border/60 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 text-sm">
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="font-display text-lg font-semibold tracking-tight"
            >
              KnT Resort
            </Link>
            <div className="hidden items-center gap-6 text-muted-foreground md:flex">
              <Link href="/rooms" className="hover:text-foreground">
                Rooms
              </Link>
              <Link href="/protected" className="hover:text-foreground">
                My bookings
              </Link>
            </div>
          </div>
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
          <h1 className="font-display mt-2 text-4xl font-semibold tracking-tight">
            Book your stay
          </h1>
          <p className="mt-3 max-w-lg text-muted-foreground">
            Signed in as {fullName || user.email}. Choose a room type and your
            dates. The front desk reviews the request and holds the room for you.
          </p>

          <div className="mt-8 rounded-2xl border border-border/60 bg-card p-6 shadow-sm">
            {rooms.length ? (
              <ReservationForm
                rooms={rooms}
                defaultRoomId={room}
                defaultCheckIn={
                  checkIn && parseISODate(checkIn) ? checkIn : undefined
                }
                defaultCheckOut={
                  checkOut && parseISODate(checkOut) ? checkOut : undefined
                }
                defaultGuests={
                  Number.isInteger(parsedGuests) && parsedGuests >= 1
                    ? parsedGuests
                    : undefined
                }
              />
            ) : (
              <div className="text-sm text-muted-foreground">
                No rooms are open for booking right now. Please call the front
                desk at +63 32 555 0148.
              </div>
            )}
          </div>
        </div>

        <Card className="h-fit border-border/60">
          <CardHeader>
            <CardTitle className="font-display text-xl">
              How booking works
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <div className="rounded-xl bg-secondary p-4">
              1. You send a request. Availability is checked across all active
              resort bookings.
            </div>
            <div className="rounded-xl bg-secondary p-4">
              2. The front desk confirms the stay and holds the room for you.
            </div>
            <div className="rounded-xl bg-secondary p-4">
              3. You pay at the resort on arrival (from 2:00 PM check-in).
            </div>
            <div className="rounded-xl bg-secondary p-4">
              You can cancel a pending or confirmed booking anytime from your
              dashboard.
            </div>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
