import { redirect } from "next/navigation";
import Link from "next/link";

import { createClient } from "@/lib/supabase/server";
import { cancelOwnReservation } from "@/app/actions/reservations";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BedDouble,
  CalendarClock,
  ChartNoAxesCombined,
  CircleDollarSign,
  ClipboardList,
  ShieldCheck,
  UserRound,
} from "lucide-react";

export const dynamic = "force-dynamic";

type Role = "customer" | "admin";

type ReservationRecord = {
  id: string;
  status: string;
  check_in: string;
  check_out: string;
  guest_count: number;
  total_amount: number;
  payment_status?: string | null;
  room_type?: {
    name?: string | null;
  } | null;
};

const currency = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const statusClasses: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  confirmed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  checked_in: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  completed: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  cancelled: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
};

function formatDate(date: string) {
  return dateFormatter.format(new Date(date));
}

function formatStay(checkIn: string, checkOut: string) {
  return `${formatDate(checkIn)} - ${formatDate(checkOut)}`;
}

function getStatusClass(status: string) {
  return statusClasses[status] ?? "bg-secondary text-secondary-foreground";
}

async function getRoleAndName(userId: string, fallbackRole: Role) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", userId)
    .maybeSingle();

  return {
    role: (data?.role as Role | undefined) ?? fallbackRole,
    fullName: data?.full_name as string | undefined,
  };
}

async function getCustomerReservations(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reservations")
    .select(
      "id,status,check_in,check_out,guest_count,total_amount,payment_status,room_type:room_types(name)",
    )
    .eq("customer_id", userId)
    .order("check_in", { ascending: true });

  if (error || !data?.length) {
    return {
      live: false,
      rows: [
        {
          id: "RSV-1001",
          status: "confirmed",
          check_in: "2026-12-21",
          check_out: "2026-12-23",
          guest_count: 2,
          total_amount: 9600,
          payment_status: "no_gateway",
          room_type: { name: "Garden Deluxe" },
        },
        {
          id: "RSV-1002",
          status: "pending",
          check_in: "2027-01-08",
          check_out: "2027-01-10",
          guest_count: 4,
          total_amount: 17800,
          payment_status: "no_gateway",
          room_type: { name: "Family Villa" },
        },
      ] satisfies ReservationRecord[],
    };
  }

  return { live: true, rows: data as ReservationRecord[] };
}

async function getAdminReservations() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reservations")
    .select(
      "id,status,check_in,check_out,guest_count,total_amount,payment_status,room_type:room_types(name)",
    )
    .order("created_at", { ascending: false })
    .limit(6);

  if (error || !data?.length) {
    return {
      live: false,
      rows: [
        {
          id: "RSV-2041",
          status: "pending",
          check_in: "2026-12-18",
          check_out: "2026-12-20",
          guest_count: 2,
          total_amount: 9600,
          payment_status: "no_gateway",
          room_type: { name: "Garden Deluxe" },
        },
        {
          id: "RSV-2042",
          status: "confirmed",
          check_in: "2026-12-22",
          check_out: "2026-12-24",
          guest_count: 5,
          total_amount: 25000,
          payment_status: "no_gateway",
          room_type: { name: "Ocean View Suite" },
        },
        {
          id: "RSV-2043",
          status: "completed",
          check_in: "2026-12-05",
          check_out: "2026-12-07",
          guest_count: 3,
          total_amount: 14500,
          payment_status: "no_gateway",
          room_type: { name: "Family Villa" },
        },
      ] satisfies ReservationRecord[],
    };
  }

  return { live: true, rows: data as ReservationRecord[] };
}

export default async function ProtectedPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const fallbackRole: Role =
    user.user_metadata?.role === "admin" ? "admin" : "customer";
  const profile = await getRoleAndName(user.id, fallbackRole);
  const role = profile.role;
  const displayName =
    profile.fullName ||
    user.user_metadata?.full_name ||
    user.email?.split("@")[0] ||
    "Guest";

  if (role === "admin") {
    const { rows, live } = await getAdminReservations();
    const totalBookings = rows.length;
    const pendingCount = rows.filter((row) => row.status === "pending").length;
    const confirmedCount = rows.filter((row) => row.status === "confirmed").length;
    const revenue = rows.reduce((sum, row) => sum + (row.total_amount || 0), 0);

    return (
      <div className="flex w-full flex-col gap-8">
        <div className="grid gap-4 md:grid-cols-[1.2fr_0.8fr]">
          <Card className="border-border/60">
            <CardHeader>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <ShieldCheck className="h-4 w-4" />
                Admin account
              </div>
              <CardTitle className="text-2xl">
                Welcome back, {displayName}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <p>
                You are viewing the admin side of the resort reservation system.
                This is the BI-focused operational view for tracking bookings,
                occupancy signals, and revenue snapshots.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild>
                  <Link href="/protected/reservations">Manage reservations</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/protected/reports">Open reports</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="text-xl">BI scope in this app</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-800 dark:text-emerald-200">
                In scope: dashboards, KPIs, reservation reports, operational
                summaries.
              </div>
              <div className="rounded-xl bg-muted p-3 text-muted-foreground">
                Deferred: enterprise warehouse, OLAP cubes, data mining, ML, big
                data, self-service BI.
              </div>
            </CardContent>
          </Card>
        </div>

        <section className="grid gap-4 md:grid-cols-4">
          {[
            {
              label: "Tracked bookings",
              value: totalBookings.toString(),
              icon: ClipboardList,
            },
            {
              label: "Pending requests",
              value: pendingCount.toString(),
              icon: CalendarClock,
            },
            {
              label: "Confirmed stays",
              value: confirmedCount.toString(),
              icon: BedDouble,
            },
            {
              label: "Revenue snapshot",
              value: currency.format(revenue || 49100),
              icon: CircleDollarSign,
            },
          ].map(({ label, value, icon: Icon }) => (
            <Card key={label} className="border-border/60">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">{label}</p>
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </div>
                <p className="mt-3 text-3xl font-semibold tracking-tight">
                  {value}
                </p>
              </CardContent>
            </Card>
          ))}
        </section>

        <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="text-xl">Latest reservations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {!live ? (
                <div className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
                  Showing seeded-style sample data until your Supabase tables are
                  created.
                </div>
              ) : null}
              {rows.map((row) => (
                <div
                  key={row.id}
                  className="rounded-2xl border border-border/60 p-4"
                >
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-sm font-medium">
                        {row.room_type?.name || "Room type"}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {formatStay(row.check_in, row.check_out)} • {row.guest_count}{" "}
                        guest{row.guest_count > 1 ? "s" : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${getStatusClass(row.status)}`}
                      >
                        {row.status}
                      </span>
                      <span className="text-sm font-medium">
                        {currency.format(row.total_amount)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="text-xl">Recommended next setup</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <div className="rounded-xl bg-secondary p-4">
                1. Confirm pending requests in Manage reservations.
              </div>
              <div className="rounded-xl bg-secondary p-4">
                2. Check guests in on arrival and complete the stay on departure.
              </div>
              <div className="rounded-xl bg-secondary p-4">
                3. Review occupancy and revenue in Open reports.
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const { rows, live } = await getCustomerReservations(user.id);
  const upcoming =
    rows.find((row) => ["confirmed", "checked_in"].includes(row.status)) ?? rows[0];
  const pendingCount = rows.filter((row) => row.status === "pending").length;
  const totalSpent = rows.reduce((sum, row) => sum + (row.total_amount || 0), 0);

  return (
    <div className="flex w-full flex-col gap-8">
      <div className="grid gap-4 md:grid-cols-[1.2fr_0.8fr]">
        <Card className="border-border/60">
          <CardHeader>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <UserRound className="h-4 w-4" />
              Customer account
            </div>
            <CardTitle className="text-2xl">Welcome, {displayName}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>
              Your guest dashboard is ready for online reservations, booking
              tracking, and future self-service reservation changes.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild>
                <Link href="/rooms">Book a room</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/auth/forgot-password">Update account access</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-xl">Current role setup</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-800 dark:text-emerald-200">
              MVP roles: `customer` and `admin`
            </div>
            <p>
              No third account type is required yet. Staff-specific accounts can
              be added later only if the operation needs delegated front-desk or
              finance access.
            </p>
          </CardContent>
        </Card>
      </div>

      <section className="grid gap-4 md:grid-cols-4">
        {[
          {
            label: "Reservations",
            value: rows.length.toString(),
            icon: ClipboardList,
          },
          {
            label: "Pending",
            value: pendingCount.toString(),
            icon: CalendarClock,
          },
          {
            label: "Upcoming stay",
            value: upcoming?.room_type?.name || "None yet",
            icon: BedDouble,
          },
          {
            label: "Booking value",
            value: currency.format(totalSpent || 27400),
            icon: CircleDollarSign,
          },
        ].map(({ label, value, icon: Icon }) => (
          <Card key={label} className="border-border/60">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{label}</p>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight">
                {value}
              </p>
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-xl">My reservations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!live ? (
              <div className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
                Showing sample reservation records until the database schema is
                created in Supabase.
              </div>
            ) : null}
            {rows.map((row) => (
              <div
                key={row.id}
                className="rounded-2xl border border-border/60 p-4"
              >
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-sm font-medium">
                      {row.room_type?.name || "Room type"}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {formatStay(row.check_in, row.check_out)} • {row.guest_count}{" "}
                      guest{row.guest_count > 1 ? "s" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${getStatusClass(row.status)}`}
                    >
                      {row.status}
                    </span>
                    <span className="text-sm font-medium">
                      {currency.format(row.total_amount)}
                    </span>
                    {["pending", "confirmed"].includes(row.status) ? (
                      <form action={cancelOwnReservation}>
                        <input type="hidden" name="reservation_id" value={row.id} />
                        <Button type="submit" size="sm" variant="outline">
                          Cancel
                        </Button>
                      </form>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader>
            <div className="flex items-center gap-2">
              <ChartNoAxesCombined className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-xl">Guest journey notes</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <div className="rounded-xl bg-secondary p-4">
              Online reservation is automated, but payment stays as a placeholder
              for now.
            </div>
            <div className="rounded-xl bg-secondary p-4">
              Availability is modeled by room type, not by each physical room.
            </div>
            <div className="rounded-xl bg-secondary p-4">
              Book from the Rooms page. Cancel a pending or confirmed stay from
              this dashboard.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
