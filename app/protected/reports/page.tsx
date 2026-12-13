import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BedDouble,
  ChartNoAxesCombined,
  CircleDollarSign,
  ClipboardList,
  TrendingUp,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentProfile } from "@/lib/auth";
import {
  ACTIVE_RESERVATION_STATUSES,
  RESERVATION_STATUSES,
  currency,
  formatMonth,
  getStatusMeta,
  nightsBetween,
  todayISO,
  type ReservationStatus,
} from "@/lib/resort";

export const dynamic = "force-dynamic";

type ReportRow = {
  id: string;
  status: ReservationStatus;
  check_in: string;
  check_out: string;
  total_amount: number;
  room_type: { name: string | null; quantity: number | null } | null;
};

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function lastMonths(count: number) {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1);
    return monthKey(date);
  });
}

function daysInMonth(key: string) {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month, 0).getDate();
}

function overlapNights(
  checkIn: string,
  checkOut: string,
  rangeStart: string,
  rangeEnd: string,
) {
  const start = checkIn > rangeStart ? checkIn : rangeStart;
  const end = checkOut < rangeEnd ? checkOut : rangeEnd;
  return start < end ? nightsBetween(start, end) : 0;
}

export default async function ReportsPage() {
  const { supabase, user, role } = await getCurrentProfile();

  if (!user) {
    redirect("/auth/login");
  }

  if (!supabase || role !== "admin") {
    redirect("/protected");
  }

  const { data, error } = await supabase
    .from("reservations")
    .select(
      "id,status,check_in,check_out,total_amount,room_type:room_types(name,quantity)",
    )
    .order("check_in", { ascending: true });

  const rows = (data ?? []) as unknown as ReportRow[];

  const revenueStatuses: ReservationStatus[] = [
    "confirmed",
    "checked_in",
    "completed",
  ];
  const revenue = rows
    .filter((row) => revenueStatuses.includes(row.status))
    .reduce((sum, row) => sum + Number(row.total_amount), 0);

  const nightsSold = rows
    .filter((row) => revenueStatuses.includes(row.status))
    .reduce((sum, row) => sum + nightsBetween(row.check_in, row.check_out), 0);

  const adr = nightsSold > 0 ? revenue / nightsSold : 0;

  const statusCounts = RESERVATION_STATUSES.map((status) => ({
    status,
    count: rows.filter((row) => row.status === status).length,
  }));

  const activeCount = rows.filter((row) =>
    ACTIVE_RESERVATION_STATUSES.includes(row.status),
  ).length;

  // Current month occupancy: room-nights sold / room-nights available.
  const thisMonth = monthKey(new Date());
  const monthStart = `${thisMonth}-01`;
  const monthEnd = `${thisMonth}-${String(daysInMonth(thisMonth)).padStart(2, "0")}`;

  const inventoryByRoom = new Map<string, number>();
  for (const row of rows) {
    const name = row.room_type?.name ?? "Room type";
    inventoryByRoom.set(name, row.room_type?.quantity ?? 1);
  }

  const roomsAvailable = Array.from(inventoryByRoom.values()).reduce(
    (sum, quantity) => sum + quantity,
    0,
  );
  const roomsSoldThisMonth = rows
    .filter((row) => ACTIVE_RESERVATION_STATUSES.includes(row.status))
    .reduce(
      (sum, row) =>
        sum + overlapNights(row.check_in, row.check_out, monthStart, monthEnd),
      0,
    );
  const roomNightsAvailable = roomsAvailable * daysInMonth(thisMonth);
  const occupancy =
    roomNightsAvailable > 0 ? (roomsSoldThisMonth / roomNightsAvailable) * 100 : 0;

  const revenueByRoom = Array.from(
    rows.reduce((map, row) => {
      if (!revenueStatuses.includes(row.status)) return map;
      const name = row.room_type?.name ?? "Room type";
      map.set(name, (map.get(name) ?? 0) + Number(row.total_amount));
      return map;
    }, new Map<string, number>()),
  ).sort((a, b) => b[1] - a[1]);

  const revenueMax = revenueByRoom[0]?.[1] ?? 0;

  const months = lastMonths(6);
  const bookingsByMonth = months.map((key) => {
    const monthRows = rows.filter((row) => row.check_in.startsWith(key));
    return {
      key,
      booked: monthRows.length,
      revenue: monthRows
        .filter((row) => revenueStatuses.includes(row.status))
        .reduce((sum, row) => sum + Number(row.total_amount), 0),
      roomNights: monthRows
        .filter((row) => ACTIVE_RESERVATION_STATUSES.includes(row.status))
        .reduce((sum, row) => sum + nightsBetween(row.check_in, row.check_out), 0),
    };
  });

  const upcomingArrivals = rows.filter(
    (row) => row.check_in >= todayISO() && row.status === "confirmed",
  ).length;

  const kpis = [
    {
      label: "Revenue (confirmed and stayed)",
      value: currency.format(revenue),
      icon: CircleDollarSign,
    },
    {
      label: "Average daily rate",
      value: adr > 0 ? currency.format(adr) : "—",
      icon: TrendingUp,
    },
    { label: "Occupancy this month", value: `${occupancy.toFixed(0)}%`, icon: BedDouble },
    { label: "Upcoming arrivals", value: upcomingArrivals.toString(), icon: ClipboardList },
  ];

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">
            <ChartNoAxesCombined className="h-4 w-4" /> Reports
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">
            Operations scorecard
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            KPIs, revenue by room type, and a six-month booking roll-up.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/protected/reservations">Manage reservations</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/protected">Dashboard</Link>
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
          Could not load reservations. Run `supabase-schema.sql` in Supabase first.
        </div>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon }) => (
          <Card key={label} className="border-border/60">
            <CardContent className="p-6">
              <div className="flex items-start justify-between gap-1">
                <p className="text-sm text-muted-foreground">{label}</p>
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight">{value}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-xl">Revenue by room type</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {revenueByRoom.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No confirmed revenue yet.
              </p>
            ) : (
              revenueByRoom.map(([name, amount]) => (
                <div key={name} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{name}</span>
                    <span>{currency.format(amount)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary">
                    <div
                      className="h-2 rounded-full bg-emerald-500"
                      style={{
                        width: `${revenueMax > 0 ? Math.max((amount / revenueMax) * 100, 4) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-xl">Reservation status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {rows.length} records in total, {activeCount} still active.
            </p>
            {statusCounts.map(({ status, count }) => {
              const meta = getStatusMeta(status);
              return (
                <div
                  key={status}
                  className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2 text-sm"
                >
                  <span className={`rounded-full px-3 py-0.5 text-xs ${meta.className}`}>
                    {meta.label}
                  </span>
                  <span className="font-medium">{count}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="text-xl">Six-month roll-up</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 text-left text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Month</th>
                  <th className="py-2 pr-4 font-medium">Bookings</th>
                  <th className="py-2 pr-4 font-medium">Room nights</th>
                  <th className="py-2 font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {bookingsByMonth.map((month) => (
                  <tr key={month.key} className="border-b border-border/40 last:border-0">
                    <td className="py-2 pr-4">{formatMonth(month.key)}</td>
                    <td className="py-2 pr-4">{month.booked}</td>
                    <td className="py-2 pr-4">{month.roomNights}</td>
                    <td className="py-2">{currency.format(month.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Month is based on check-in date. Revenue counts confirmed, checked-in,
            and completed stays. Inventory assumes {roomsAvailable} rooms across
            all room types.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
