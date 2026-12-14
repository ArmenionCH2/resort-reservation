import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  BedDouble,
  Car,
  Clock,
  Coffee,
  MapPin,
  Phone,
  Plane,
  Waves,
  Wifi,
} from "lucide-react";

import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Button } from "@/components/ui/button";
import { addDaysISO, currency, todayISO } from "@/lib/resort";
import { getSession } from "@/lib/auth";
import { fetchRoomTypes } from "@/lib/rooms";

export const dynamic = "force-dynamic";

const amenities = [
  { label: "Pool and sun deck", icon: Waves },
  { label: "Direct beach access", icon: MapPin },
  { label: "Breakfast included", icon: Coffee },
  { label: "Free parking", icon: Car },
  { label: "Wi-Fi in all rooms", icon: Wifi },
  { label: "Airport transfer on request", icon: Plane },
];

export default async function Home() {
  const { supabase } = await getSession();
  const { rooms } = await fetchRoomTypes(supabase);
  const today = todayISO();
  const defaultCheckOut = addDaysISO(today, 2);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <nav className="sticky top-0 z-30 w-full border-b border-border/60 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 text-sm">
          <div className="flex items-center gap-8">
            <Link href="/" className="font-display text-lg font-semibold tracking-tight">
              KnT Resort
            </Link>
            <div className="hidden items-center gap-6 text-muted-foreground md:flex">
              <a href="#rooms" className="hover:text-foreground">
                Rooms
              </a>
              <a href="#amenities" className="hover:text-foreground">
                Amenities
              </a>
              <a href="#contact" className="hover:text-foreground">
                Contact
              </a>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ThemeSwitcher />
            <Suspense>
              <AuthButton />
            </Suspense>
          </div>
        </div>
      </nav>

      <section className="relative isolate overflow-hidden">
        <Image
          src="/images/hero.png"
          alt="Coastal villa at KnT Resort at golden hour"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/70 via-slate-950/40 to-slate-950/80" />
        <div className="relative mx-auto w-full max-w-6xl px-5 py-24 text-white md:py-36">
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-[0.3em] text-white/70">
              Talisay, Cebu
            </p>
            <h1 className="font-display mt-4 text-4xl font-semibold leading-tight tracking-tight md:text-6xl">
              A quiet stretch of coast, kept simple.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/80 md:text-lg">
              Coastal rooms, warm water, and slow mornings. Check live room
              availability in seconds and pay when you arrive.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/rooms">
                  Book a stay
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              >
                <a href="#rooms">See our rooms</a>
              </Button>
            </div>
            <form
              action="/rooms"
              method="get"
              className="mt-10 grid max-w-2xl gap-3 rounded-2xl border border-white/20 bg-slate-950/60 p-4 backdrop-blur sm:grid-cols-4"
            >
              <label className="grid gap-1 text-xs text-white/75">
                Check-in
                <input
                  type="date"
                  name="check_in"
                  min={today}
                  defaultValue={today}
                  required
                  className="h-9 rounded-md border border-white/20 bg-white/10 px-2.5 text-sm text-white [color-scheme:dark]"
                />
              </label>
              <label className="grid gap-1 text-xs text-white/75">
                Check-out
                <input
                  type="date"
                  name="check_out"
                  min={today}
                  defaultValue={defaultCheckOut}
                  required
                  className="h-9 rounded-md border border-white/20 bg-white/10 px-2.5 text-sm text-white [color-scheme:dark]"
                />
              </label>
              <label className="grid gap-1 text-xs text-white/75">
                Guests
                <input
                  type="number"
                  name="guests"
                  min={1}
                  max={10}
                  defaultValue={2}
                  required
                  className="h-9 rounded-md border border-white/20 bg-white/10 px-2.5 text-sm text-white"
                />
              </label>
              <div className="flex items-end">
                <Button type="submit" className="h-9 w-full">
                  Check dates
                </Button>
              </div>
            </form>
          </div>
          <dl className="mt-16 grid max-w-2xl grid-cols-2 gap-6 border-t border-white/20 pt-6 text-sm text-white/80 md:grid-cols-3">
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <dt className="text-white">Check-in</dt>
                <dd>From 2:00 PM</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <dt className="text-white">Check-out</dt>
                <dd>Until 12:00 NN</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <dt className="text-white">Front desk</dt>
                <dd>+63 32 555 0148</dd>
              </div>
            </div>
          </dl>
        </div>
      </section>

      <section id="rooms" className="mx-auto w-full max-w-6xl px-5 py-20">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Rooms
            </p>
            <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
              Pick the room that fits your stay
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-muted-foreground">
            Rates are per night and include breakfast for all guests. The front
            desk confirms every request.
          </p>
        </div>

        {rooms.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-border/60 bg-card p-6 text-sm text-muted-foreground">
            The room list is not available right now. Please call the front desk
            at +63 32 555 0148.
          </p>
        ) : (
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {rooms.map((room) => (
              <article
                key={room.id}
                className="flex flex-col overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-secondary">
                  <Image
                    src={room.image_url || "/images/hero.png"}
                    alt={room.name}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover transition duration-500 hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                    <BedDouble className="h-4 w-4" />
                    {room.base_capacity}&ndash;{room.max_capacity} guests
                  </div>
                  <h3 className="font-display mt-3 text-2xl font-semibold">
                    {room.name}
                  </h3>
                  <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">
                    {room.description}
                  </p>
                  <ul className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
                    {(room.amenities ?? []).slice(0, 4).map((amenity) => (
                      <li key={amenity} className="rounded-full bg-secondary px-3 py-1">
                        {amenity}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 flex items-end justify-between border-t border-border/60 pt-5">
                    <div>
                      <p className="text-xl font-semibold">
                        {currency.format(Number(room.base_price))}
                      </p>
                      <p className="text-xs text-muted-foreground">per night</p>
                    </div>
                    <Button asChild variant="outline">
                      <Link href={`/reserve?room=${room.id}`}>Reserve</Link>
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section id="amenities" className="border-y border-border/60 bg-secondary/60">
        <div className="mx-auto w-full max-w-6xl px-5 py-20">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Amenities
          </p>
          <h2 className="font-display mt-2 max-w-xl text-3xl font-semibold tracking-tight md:text-4xl">
            Everything you need for an easy stay
          </h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {amenities.map(({ label, icon: Icon }) => (
              <div key={label} className="flex items-center gap-3 text-sm">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-primary shadow-sm">
                  <Icon className="h-5 w-5" />
                </span>
                {label}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="mx-auto w-full max-w-6xl px-5 py-20">
        <div className="grid gap-10 md:grid-cols-2 md:items-center">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Find us
            </p>
            <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
              On the quiet end of the coast
            </h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">
              Fifteen minutes from the town center, past the fishing village.
              Look for the wooden gate and the tall palms.
            </p>
            <div className="mt-8 space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 text-primary" />
                <p>
                  Punta Verde Road, Barangay Talisay
                  <br />
                  Talisay, Cebu 6045
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 text-primary" />
                <p>+63 32 555 0148</p>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 text-primary" />
                <p>Front desk open daily, 6:00 AM to 10:00 PM</p>
              </div>
            </div>
          </div>
          <div className="rounded-3xl border border-border/60 bg-card p-8 shadow-sm">
            <h3 className="font-display text-2xl font-semibold">
              Ready to book?
            </h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Create a guest account, choose your dates, and send a request.
              You pay at the resort on arrival, so there is nothing to settle
              online.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild>
                <Link href="/rooms">Check availability</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/auth/sign-up">Create an account</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-border/60 py-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-5 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>KnT Resort, Talisay, Cebu</p>
          <div className="flex items-center gap-4">
            <Link href="/rooms" className="hover:text-foreground">
              Rooms
            </Link>
            <Link href="/protected" className="hover:text-foreground">
              My bookings
            </Link>
            <Link href="/auth/login" className="hover:text-foreground">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
