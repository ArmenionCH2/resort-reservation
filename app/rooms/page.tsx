import Image from "next/image";
import Link from "next/link";
import { BedDouble, CalendarSearch, Check, Users } from "lucide-react";

import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSession } from "@/lib/auth";
import { fetchRoomAvailability } from "@/lib/availability";
import { fetchRoomTypes } from "@/lib/rooms";
import {
  addDaysISO,
  currency,
  nightsBetween,
  parseISODate,
  todayISO,
} from "@/lib/resort";

export const dynamic = "force-dynamic";

export default async function RoomsPage({
  searchParams,
}: {
  searchParams: Promise<{ check_in?: string; check_out?: string; guests?: string }>;
}) {
  const { check_in: rawCheckIn, check_out: rawCheckOut, guests: rawGuests } =
    await searchParams;

  const today = todayISO();
  const checkIn = rawCheckIn && parseISODate(rawCheckIn) ? rawCheckIn : "";
  const checkOut =
    rawCheckOut && parseISODate(rawCheckOut) && (!checkIn || rawCheckOut > checkIn)
      ? rawCheckOut
      : "";
  const parsedGuests = Number(rawGuests);
  const guests =
    Number.isInteger(parsedGuests) && parsedGuests >= 1 ? parsedGuests : 2;

  const hasValidDates = Boolean(
    checkIn && checkOut && checkIn >= today && checkOut > checkIn,
  );
  const nights = hasValidDates ? nightsBetween(checkIn, checkOut) : 0;

  const { supabase } = await getSession();
  const [{ rooms, error }, availabilityMap] = await Promise.all([
    fetchRoomTypes(supabase),
    hasValidDates
      ? fetchRoomAvailability(supabase, checkIn, checkOut)
      : Promise.resolve(null),
  ]);

  return (
    <main className="min-h-screen bg-background">
      <nav className="sticky top-0 z-20 w-full border-b border-border/60 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 text-sm">
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="font-display text-lg font-semibold tracking-tight"
            >
              KnT Resort
            </Link>
            <div className="hidden items-center gap-6 text-muted-foreground md:flex">
              <Link href="/rooms" className="text-foreground">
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

      <section className="mx-auto w-full max-w-6xl px-5 py-14">
        <div className="max-w-2xl">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Rooms
          </p>
          <h1 className="font-display mt-2 text-4xl font-semibold tracking-tight">
            Choose your room
          </h1>
          <p className="mt-3 text-muted-foreground">
            Rates are per night and include breakfast. Check dates below to see
            live unit availability, then book online and pay at the resort.
          </p>
        </div>

        <Card className="mt-8 border-border/60">
          <CardContent className="p-5">
            <form
              action="/rooms"
              method="get"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_0.7fr_auto]"
            >
              <div className="grid gap-1.5">
                <Label htmlFor="check_in">Check-in</Label>
                <Input
                  id="check_in"
                  name="check_in"
                  type="date"
                  min={today}
                  defaultValue={checkIn || today}
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="check_out">Check-out</Label>
                <Input
                  id="check_out"
                  name="check_out"
                  type="date"
                  min={checkIn || today}
                  defaultValue={checkOut || addDaysISO(today, 2)}
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="guests">Guests</Label>
                <Input
                  id="guests"
                  name="guests"
                  type="number"
                  min={1}
                  max={10}
                  defaultValue={guests}
                  required
                />
              </div>
              <div className="flex items-end gap-2">
                <Button type="submit" className="w-full sm:w-auto">
                  <CalendarSearch className="mr-2 h-4 w-4" />
                  Check availability
                </Button>
                {hasValidDates ? (
                  <Button asChild variant="outline">
                    <Link href="/rooms">Clear</Link>
                  </Button>
                ) : null}
              </div>
            </form>
            {rawCheckIn && rawCheckOut && !hasValidDates ? (
              <p className="mt-3 text-xs text-rose-600 dark:text-rose-400">
                Choose a check-in date today or later, with check-out after
                check-in.
              </p>
            ) : null}
          </CardContent>
        </Card>

        {rooms.length === 0 ? (
          <Card className="mt-10 border-border/60">
            <CardContent className="p-6 text-sm text-muted-foreground">
              {error
                ? "The room list could not be loaded. Please try again later or call the front desk at +63 32 555 0148."
                : "No rooms are open for booking right now. Please call the front desk at +63 32 555 0148."}
            </CardContent>
          </Card>
        ) : (
          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => {
              const availability = availabilityMap?.get(room.id);
              const availableUnits = availability
                ? availability.available_units
                : room.quantity;
              const isSoldOut = hasValidDates && availability ? availableUnits <= 0 : false;
              const overCapacity = Boolean(rawGuests) && guests > room.max_capacity;

              const reserveParams = new URLSearchParams({ room: room.id });
              if (hasValidDates) {
                reserveParams.set("check_in", checkIn);
                reserveParams.set("check_out", checkOut);
                reserveParams.set(
                  "guests",
                  String(Math.min(guests, room.max_capacity)),
                );
              }

              return (
                <Card key={room.id} className="flex flex-col overflow-hidden border-border/60">
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-secondary">
                    <Image
                      src={room.image_url || "/images/hero.png"}
                      alt={room.name}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      className="object-cover"
                    />
                  </div>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="font-display text-2xl">
                        {room.name}
                      </CardTitle>
                      {hasValidDates && availability ? (
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            isSoldOut
                              ? "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                              : availableUnits <= 2
                                ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          }`}
                        >
                          {isSoldOut
                            ? "Sold out"
                            : `${availableUnits} unit${availableUnits === 1 ? "" : "s"} left`}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-4 pt-2 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Users className="h-4 w-4" />
                        {room.base_capacity}&ndash;{room.max_capacity} guests
                      </span>
                      <span className="flex items-center gap-1">
                        <BedDouble className="h-4 w-4" />
                        {room.quantity} total unit{room.quantity === 1 ? "" : "s"}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col gap-5">
                    <p className="text-sm leading-6 text-muted-foreground">
                      {room.description}
                    </p>
                    <ul className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      {(room.amenities ?? []).map((amenity) => (
                        <li
                          key={amenity}
                          className="flex items-center gap-1 rounded-full bg-secondary px-3 py-1"
                        >
                          <Check className="h-3 w-3" />
                          {amenity}
                        </li>
                      ))}
                    </ul>
                    {overCapacity ? (
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        Fits up to {room.max_capacity} guests (you searched for{" "}
                        {guests}).
                      </p>
                    ) : null}
                    <div className="mt-auto flex items-end justify-between gap-3 border-t border-border/60 pt-4">
                      <div>
                        <p className="text-2xl font-semibold">
                          {currency.format(Number(room.base_price))}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {hasValidDates && nights > 0
                            ? `${currency.format(Number(room.base_price) * nights)} est. for ${nights} night${nights === 1 ? "" : "s"}`
                            : "per night"}
                        </p>
                      </div>
                      {isSoldOut ? (
                        <Button disabled variant="outline">
                          Unavailable
                        </Button>
                      ) : (
                        <Button asChild>
                          <Link href={`/reserve?${reserveParams.toString()}`}>
                            Reserve
                          </Link>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <Card className="mt-10 border-border/60">
          <CardContent className="flex flex-col gap-3 p-6 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
            <p>
              Check-in is from 2:00 PM and check-out is until 12:00 NN. Call the
              front desk at +63 32 555 0148 for late arrivals.
            </p>
            <Button asChild variant="outline">
              <Link href="/protected">View my bookings</Link>
            </Button>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
