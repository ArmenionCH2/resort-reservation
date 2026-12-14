import Link from "next/link";
import { Suspense } from "react";

import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { getCurrentProfile } from "@/lib/auth";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, role } = await getCurrentProfile();
  const isAdmin = role === "admin";

  const links = isAdmin
    ? [
        { href: "/protected/reservations", label: "Reservations" },
        { href: "/protected/rooms", label: "Rooms" },
        { href: "/protected/reports", label: "BI Reports" },
      ]
    : [
        { href: "/protected", label: "My bookings" },
        { href: "/rooms", label: "Rooms" },
        { href: "/reserve", label: "Book a stay" },
      ];

  return (
    <main className="min-h-screen bg-background">
      <div className="flex min-h-screen flex-col">
        <nav className="sticky top-0 z-30 w-full border-b border-border/60 bg-background/90 backdrop-blur">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 text-sm">
            <div className="flex items-center gap-8">
              <Link
                href="/"
                className="font-display text-lg font-semibold tracking-tight"
              >
                KnT Resort
              </Link>
              <div className="hidden items-center gap-6 text-muted-foreground md:flex">
                {links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ThemeSwitcher />
              <Suspense>
                <AuthButton />
              </Suspense>
            </div>
          </div>
          <div className="flex gap-4 border-t border-border/60 px-5 py-2 text-xs text-muted-foreground md:hidden">
            {links.map((link) => (
              <Link key={link.href} href={link.href} className="hover:text-foreground">
                {link.label}
              </Link>
            ))}
          </div>
        </nav>

        <div className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 md:py-10">
          {children}
        </div>

        <footer className="border-t border-border/60 py-6">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-5 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
            <p>KnT Resort, Talisay, Cebu</p>
            <p>
              {user?.email ?? "Guest"} · {isAdmin ? "Admin" : "Customer"}
            </p>
          </div>
        </footer>
      </div>
    </main>
  );
}
