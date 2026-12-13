import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Button } from "@/components/ui/button";
import { hasEnvVars } from "@/lib/utils";
import Link from "next/link";
import { Suspense } from "react";
import {
  CalendarCheck2,
  ChartNoAxesCombined,
  Hotel,
  ShieldCheck,
  Users,
} from "lucide-react";

export default function Home() {
  const roomTypes = [
    {
      name: "Garden Deluxe",
      description: "For couples and weekend guests who want comfort near the pool.",
      price: "₱4,800 / night",
    },
    {
      name: "Family Villa",
      description: "For larger groups with extra beds, lounge space, and breakfast.",
      price: "₱8,900 / night",
    },
    {
      name: "Ocean View Suite",
      description: "For premium stays with a private balcony and late checkout perks.",
      price: "₱12,500 / night",
    },
  ];

  const metrics = [
    { label: "Room Types", value: "3", icon: Hotel },
    { label: "Booking Statuses", value: "4", icon: CalendarCheck2 },
    { label: "Admin KPIs", value: "5+", icon: ChartNoAxesCombined },
    { label: "User Roles", value: "2", icon: Users },
  ];

  const features = [
    {
      title: "Customer Portal",
      description:
        "Guests can sign up, browse room types, submit reservations, and track upcoming stays.",
      icon: Users,
    },
    {
      title: "Automated Reservation Flow",
      description:
        "The system is designed around instant online reservation requests without requiring real payment integration yet.",
      icon: CalendarCheck2,
    },
    {
      title: "Admin Dashboard",
      description:
        "Admins can monitor occupancy, pending bookings, revenue estimates, and room availability from one place.",
      icon: ChartNoAxesCombined,
    },
    {
      title: "Supabase-Ready Security",
      description:
        "Authentication and role-based access stay aligned with your current GitHub, Vercel, and Supabase stack.",
      icon: ShieldCheck,
    },
  ];

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen flex-col items-center">
        <nav className="sticky top-0 z-20 w-full border-b border-border/60 bg-background/95 backdrop-blur">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 text-sm">
            <div className="flex items-center gap-6">
              <Link href="/" className="font-semibold tracking-tight">
                KnT Resort
              </Link>
              <div className="hidden items-center gap-4 text-muted-foreground md:flex">
                <a href="#features" className="hover:text-foreground">
                  Features
                </a>
                <a href="#inventory" className="hover:text-foreground">
                  Room Types
                </a>
                <a href="#workflow" className="hover:text-foreground">
                  Workflow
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

        <section className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-20 px-5 py-10 md:py-16">
          <div className="grid gap-10 lg:grid-cols-[1.3fr_0.7fr] lg:items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
KnT Resort online reservations
              </div>
              <div className="space-y-4">
                <h1 className="max-w-3xl text-4xl font-semibold tracking-tight md:text-6xl">
                  Stay where the coast meets comfort.
                </h1>
                <p className="max-w-2xl text-base text-muted-foreground md:text-lg">
                  Choose a room type, pick your dates, and send your reservation
                  online. The front desk confirms your stay, and you pay at the
                  resort.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href="/rooms">Book a stay</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/auth/sign-up">Create guest account</Link>
                </Button>
              </div>
              {!hasEnvVars ? (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
                  Add your Supabase URL and publishable key in `.env.local` to
                  enable live authentication and database-backed reservations.
                </div>
              ) : null}
            </div>

            <div className="rounded-3xl border border-border/60 bg-card p-6 shadow-sm">
              <div className="space-y-5">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Reservation Flow
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold">
                    Guest books online, admin monitors operations.
                  </h2>
                </div>
                <div className="grid gap-3">
                  <div className="rounded-2xl bg-secondary p-4">
                    <p className="text-sm font-medium">1. Guest signs up</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Customer accounts default to the `customer` role and enter
                      the booking portal.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-secondary p-4">
                    <p className="text-sm font-medium">2. Reservation submitted</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      The system records date range, guest count, selected room
                      type, and payment method placeholder.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-secondary p-4">
                    <p className="text-sm font-medium">3. Admin tracks KPIs</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Occupancy, pending requests, and revenue are summarized in
                      one dashboard.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <section className="grid gap-4 md:grid-cols-4">
            {metrics.map(({ label, value, icon: Icon }) => (
              <div
                key={label}
                className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">{label}</p>
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </div>
                <p className="mt-3 text-3xl font-semibold tracking-tight">
                  {value}
                </p>
              </div>
            ))}
          </section>

          <section id="features" className="space-y-6">
            <div className="space-y-2">
              <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
                Features
              </p>
              <h2 className="text-3xl font-semibold tracking-tight">
                Focused on what a single resort system actually needs
              </h2>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {features.map(({ title, description, icon: Icon }) => (
                <div
                  key={title}
                  className="rounded-3xl border border-border/60 bg-card p-6 shadow-sm"
                >
                  <Icon className="h-5 w-5 text-emerald-600" />
                  <h3 className="mt-4 text-xl font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section
            id="inventory"
            className="grid gap-6 rounded-3xl border border-border/60 bg-card p-6 shadow-sm md:grid-cols-3"
          >
            {roomTypes.map((room) => (
              <div key={room.name} className="rounded-2xl bg-secondary p-5">
                <p className="text-sm font-medium text-muted-foreground">
                  Room Type
                </p>
                <h3 className="mt-2 text-2xl font-semibold">{room.name}</h3>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {room.description}
                </p>
                <p className="mt-5 text-sm font-semibold">{room.price}</p>
              </div>
            ))}
          </section>

          <section
            id="workflow"
            className="grid gap-4 rounded-3xl border border-border/60 bg-gradient-to-br from-emerald-500/10 via-background to-background p-6 md:grid-cols-3"
          >
            <div className="rounded-2xl bg-background/80 p-5">
              <p className="text-sm font-medium text-muted-foreground">
                Customer side
              </p>
              <p className="mt-2 text-lg font-semibold">Browse and reserve</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Guests create an account, choose a room type, and send a
                reservation online.
              </p>
            </div>
            <div className="rounded-2xl bg-background/80 p-5">
              <p className="text-sm font-medium text-muted-foreground">
                Admin side
              </p>
              <p className="mt-2 text-lg font-semibold">Operate and review</p>
              <p className="mt-2 text-sm text-muted-foreground">
                The admin dashboard tracks status counts, estimated revenue, and
                room availability.
              </p>
            </div>
            <div className="rounded-2xl bg-background/80 p-5">
              <p className="text-sm font-medium text-muted-foreground">
                BI scope
              </p>
              <p className="mt-2 text-lg font-semibold">Practical, not bloated</p>
              <p className="mt-2 text-sm text-muted-foreground">
                KPIs and reports stay in scope. Warehousing, mining, OLAP
                cubes, and AI forecasting stay out for now.
              </p>
            </div>
          </section>
        </section>

        <footer className="w-full border-t border-border/60 py-8">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-5 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
            <p>KnT Resort Reservation System</p>
            <div className="flex items-center gap-3">
              <Link href="/auth/login" className="hover:text-foreground">
                Admin / Guest Login
              </Link>
              <Link href="/rooms" className="hover:text-foreground">
                Rooms
              </Link>
              <Link href="/protected" className="hover:text-foreground">
                Dashboard
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
