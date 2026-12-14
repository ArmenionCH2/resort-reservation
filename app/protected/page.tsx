import { redirect } from "next/navigation";
import Link from "next/link";
import { BedDouble, CalendarClock, CircleDollarSign, Moon } from "lucide-react";

import { CancelReservationButton } from "@/components/cancel-reservation-button";
import { ProfileForm } from "@/components/profile-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentProfile } from "@/lib/auth";
import {
  ACTIVE_RESERVATION_STATUSES,
  currency,
  formatDateTime,
  formatStay,
  getPaymentStatusMeta,
  getStatusMeta,
  nightsBetween,
  todayISO,
} from "@/lib/resort";

export const dynamic = "force-dynamic";

type ActivityRow = {
  id: string;
  action: string;
  notes: string | null;
  created_at: string;
};

type ReservationRow = {
  id: string;
  reservation_code: string;
  status: string;
  payment_status: string;
  check_in: string;
  check_out: string;
  guest_count: number;
  total_amount: number;
  special_requests: string | null;
  room_type: { name: string | null } | null;
  activity: ActivityRow[] | null;
};

type ViewTab = "all" | "active" | "completed" | "cancelled";

const tabs: { key: ViewTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

export default async function ProtectedPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { supabase, user, role, fullName, phone } = await getCurrentProfile();

  if (!supabase || !user) {
    redirect("/auth/login");
  }

  if (role === "admin") {
    redirect("/protected/reservations");
  }

  const { view } = await searchParams;
  const activeTab: ViewTab = tabs.some((t) => t.key === view)
    ? (view as ViewTab)
    : "all";

  const { data, error } = await supabase
    .from("reservations")
    .select(
      "id,reservation_code,status,payment_status,check_in,check_out,guest_count,total_amount,special_requests,room_type:room_types(name),activity:reservation_activity(id,action,notes,created_at)",
    )
    .eq("customer_id", user.id)
    .order("check_in", { ascending: false });

  const rows = (data ?? []) as unknown as ReservationRow[];
  const displayName =
    fullName ||
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split("@")[0] ||
    "Guest";

  const active = rows.filter((row) =>
    ACTIVE_RESERVATION_STATUSES.includes(
      row.status as (typeof ACTIVE_RESERVATION_STATUSES)[number],
    ),
  );
  const upcoming = [...active]
    .filter((row) => row.check_out >= todayISO())
    .sort((a, b) => a.check_in.localeCompare(b.check_in))[0];
  const nightsBooked = rows
    .filter((row) => row.status !== "cancelled")
    .reduce((sum, row) => sum + nightsBetween(row.check_in, row.check_out), 0);
  const bookingValue = rows
    .filter((row) => row.status !== "cancelled")
    .reduce((sum, row) => sum + Number(row.total_amount), 0);

  const filteredRows = rows.filter((row) => {
    if (activeTab === "active") {
      return ACTIVE_RESERVATION_STATUSES.includes(
        row.status as (typeof ACTIVE_RESERVATION_STATUSES)[number],
      );
    }
    if (activeTab === "completed") return row.status === "completed";
    if (activeTab === "cancelled") return row.status === "cancelled";
    return true;
  });

  const kpis = [
    {
      label: "Upcoming stay",
      value: upcoming
        ? formatStay(upcoming.check_in, upcoming.check_out)
        : "None yet",
      icon: CalendarClock,
    },
    {
      label: "Active bookings",
      value: active.length.toString(),
      icon: BedDouble,
    },
    {
      label: "Nights booked",
      value: nightsBooked.toString(),
      icon: Moon,
    },
    {
      label: "Booking value",
      value: currency.format(bookingValue),
      icon: CircleDollarSign,
    },
  ];

  return (
    <div className="flex w-full flex-col gap-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
            My bookings
          </p>
          <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight">
            Welcome, {displayName}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            {upcoming
              ? `Your next stay is ${formatStay(upcoming.check_in, upcoming.check_out)}. Pay at the front desk when you arrive.`
              : "You have no upcoming stay. Pick a room and send a request when you are ready."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild>
            <Link href="/rooms">Book a room</Link>
          </Button>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon }) => (
          <Card key={label} className="border-border/60">
            <CardContent className="p-6">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm text-muted-foreground">{label}</p>
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <p className="mt-3 text-xl font-semibold tracking-tight">
                {value}
              </p>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card className="border-border/60">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-xl">Reservations</CardTitle>
          <div className="flex flex-wrap gap-2 text-xs">
            {tabs.map((tab) => (
              <Link
                key={tab.key}
                href={
                  tab.key === "all"
                    ? "/protected"
                    : `/protected?view=${tab.key}`
                }
                className={`rounded-full border px-3 py-1 ${
                  activeTab === tab.key
                    ? "bg-secondary font-medium text-foreground"
                    : "border-border/60 text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {error ? (
            <div className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
              Reservations could not be loaded. Refresh the page or try again
              later.
            </div>
          ) : null}

          {!error && filteredRows.length === 0 ? (
            <div className="rounded-xl bg-secondary p-6 text-sm text-muted-foreground">
              {rows.length === 0 ? (
                <>
                  You have no reservations yet.{" "}
                  <Link
                    href="/rooms"
                    className="font-medium text-foreground underline"
                  >
                    See our rooms
                  </Link>
                  .
                </>
              ) : (
                "No reservations match this filter."
              )}
            </div>
          ) : null}

          {filteredRows.map((row) => {
            const meta = getStatusMeta(row.status);
            const paymentMeta = getPaymentStatusMeta(row.payment_status);
            const canCancel = ["pending", "confirmed"].includes(row.status);
            const nights = nightsBetween(row.check_in, row.check_out);
            const sortedActivity = [...(row.activity ?? [])].sort((a, b) =>
              b.created_at.localeCompare(a.created_at),
            );

            return (
              <div
                key={row.id}
                className="rounded-2xl border border-border/60 p-4"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {row.reservation_code}
                      </span>
                      <span
                        className={`rounded-full px-3 py-0.5 text-xs font-medium ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs ${paymentMeta.className}`}
                      >
                        {paymentMeta.label}
                      </span>
                    </div>
                    <p className="font-medium">
                      {row.room_type?.name ?? "Room type"} · {row.guest_count}{" "}
                      guest{row.guest_count > 1 ? "s" : ""}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {formatStay(row.check_in, row.check_out)} · {nights}{" "}
                      night{nights === 1 ? "" : "s"}
                    </p>
                    {row.special_requests ? (
                      <p className="text-xs text-muted-foreground">
                        Request: {row.special_requests}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold">
                      {currency.format(Number(row.total_amount))}
                    </span>
                    {canCancel ? (
                      <CancelReservationButton
                        reservationId={row.id}
                        code={row.reservation_code}
                      />
                    ) : null}
                  </div>
                </div>

                {sortedActivity.length > 0 ? (
                  <div className="mt-3 border-t border-border/50 pt-3">
                    <p className="text-xs font-medium text-muted-foreground">
                      Activity history
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                      {sortedActivity.slice(0, 3).map((item) => (
                        <li key={item.id}>
                          <span className="font-mono text-foreground">
                            {item.action}
                          </span>{" "}
                          · {formatDateTime(item.created_at)}
                          {item.notes ? ` — ${item.notes}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="text-lg">Guest contact details</CardTitle>
        </CardHeader>
        <CardContent>
          <ProfileForm
            defaultFullName={fullName ?? ""}
            defaultPhone={phone ?? ""}
            email={user.email ?? ""}
          />
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardContent className="flex flex-col gap-3 p-6 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>
            Check-in is from 2:00 PM and check-out is until 12:00 NN. You can
            manage or cancel eligible reservations directly from this dashboard.
          </p>
          <Button asChild variant="outline">
            <Link href="/rooms">View rooms</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
