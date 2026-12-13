import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import Link from "next/link";
import { Suspense } from "react";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-background">
      <div className="flex min-h-screen flex-col items-center">
        <nav className="w-full border-b border-border/60 bg-background/95 backdrop-blur">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 text-sm">
            <div className="flex items-center gap-6">
              <Link href="/" className="font-semibold tracking-tight">
                KnT Resort
              </Link>
              <div className="hidden items-center gap-4 text-muted-foreground md:flex">
                <Link href="/protected" className="hover:text-foreground">
                  Dashboard
                </Link>
                <Link href="/rooms" className="hover:text-foreground">
                  Book a room
                </Link>
                <Link
                  href="/protected/reservations"
                  className="hover:text-foreground"
                >
                  Reservations
                </Link>
                <Link href="/protected/reports" className="hover:text-foreground">
                  Reports
                </Link>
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

        <div className="flex w-full flex-1 justify-center px-5 py-8 md:py-10">
          <div className="w-full max-w-6xl">
            <div className="mb-8 rounded-3xl border border-border/60 bg-card p-6 shadow-sm">
              <p className="text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Operations Center
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">
                Reservation dashboard
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                Customer and admin workflows live in one system. Customers book
                and manage stays, while admins confirm reservations and review
                occupancy and revenue.
              </p>
            </div>

          {children}
          </div>
        </div>

        <footer className="w-full border-t border-border/60 py-6">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 text-xs text-muted-foreground">
            <p>KnT Resort Reservation System</p>
            <p>Customer and admin access secured by Supabase Auth</p>
          </div>
        </footer>
      </div>
    </main>
  );
}
