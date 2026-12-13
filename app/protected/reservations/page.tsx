import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";

import { updateReservationStatus } from "@/app/actions/reservations";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentProfile } from "@/lib/auth";
import {
  RESERVATION_STATUSES,
  STATUS_FLOW,
  currency,
  formatStay,
  getStatusMeta,
  type ReservationStatus,
} from "@/lib/resort";

export const dynamic = "force-dynamic";

type AdminReservationRow = {
  id: string;
  reservation_code: string;
  status: ReservationStatus;
  check_in: string;
  check_out: string;
  guest_count: number;
  total_amount: number;
  payment_status: string;
  created_at: string;
  room_type: { name: string | null } | null;
  customer: { full_name: string | null } | null;
};

const actionLabels: Record<ReservationStatus, string> = {
  pending: "Move to pending",
  confirmed: "Confirm",
  checked_in: "Check in",
  completed: "Complete",
  cancelled: "Cancel",
};

export default async function AdminReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { supabase, user, role } = await getCurrentProfile();

  if (!user) {
    redirect("/auth/login");
  }

  if (!supabase || role !== "admin") {
    redirect("/protected");
  }

  const { status } = await searchParams;
  const filter = RESERVATION_STATUSES.includes(status as ReservationStatus)
    ? (status as ReservationStatus)
    : null;

  let query = supabase
    .from("reservations")
    .select(
      "id,reservation_code,status,check_in,check_out,guest_count,total_amount,payment_status,created_at,room_type:room_types(name),customer:profiles(full_name)",
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (filter) {
    query = query.eq("status", filter);
  }

  const { data, error } = await query;
  const rows = (data ?? []) as unknown as AdminReservationRow[];

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">
            <ShieldCheck className="h-4 w-4" /> Admin
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">
            All reservations
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Confirm requests, check guests in, and close completed stays.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/protected/reports">Open reports</Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link
          href="/protected/reservations"
          className={`rounded-full border px-3 py-1 ${
            filter ? "border-border/60 text-muted-foreground" : "bg-secondary font-medium"
          }`}
        >
          All
        </Link>
        {RESERVATION_STATUSES.map((item) => (
          <Link
            key={item}
            href={`/protected/reservations?status=${item}`}
            className={`rounded-full border px-3 py-1 ${
              filter === item
                ? "bg-secondary font-medium"
                : "border-border/60 text-muted-foreground"
            }`}
          >
            {getStatusMeta(item).label}
          </Link>
        ))}
      </div>

      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="text-xl">
            {filter ? `${getStatusMeta(filter).label} reservations` : "Latest first"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {error ? (
            <div className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
              Could not load reservations. Check that `supabase-schema.sql` has
              run in this project.
            </div>
          ) : null}

          {!error && rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No reservations in this view yet.
            </p>
          ) : null}

          {rows.map((row) => {
            const meta = getStatusMeta(row.status);
            const nextStatuses = STATUS_FLOW[row.status] ?? [];

            return (
              <div key={row.id} className="rounded-2xl border border-border/60 p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {row.reservation_code}
                      </span>
                      <span
                        className={`rounded-full px-3 py-0.5 text-xs font-medium ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="font-medium">
                      {row.room_type?.name ?? "Room type"} •{" "}
                      {row.customer?.full_name ?? "Guest"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {formatStay(row.check_in, row.check_out)} • {row.guest_count}{" "}
                      guest{row.guest_count === 1 ? "" : "s"} •{" "}
                      {currency.format(Number(row.total_amount))}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {nextStatuses.length === 0 ? (
                      <span className="text-xs text-muted-foreground">
                        Final status
                      </span>
                    ) : (
                      nextStatuses.map((next) => (
                        <form key={next} action={updateReservationStatus}>
                          <input type="hidden" name="reservation_id" value={row.id} />
                          <input type="hidden" name="status" value={next} />
                          <Button
                            type="submit"
                            size="sm"
                            variant={next === "cancelled" ? "outline" : "default"}
                          >
                            {actionLabels[next]}
                          </Button>
                        </form>
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
