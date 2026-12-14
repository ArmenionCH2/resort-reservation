import Link from "next/link";
import { redirect } from "next/navigation";
import { Search, ShieldCheck } from "lucide-react";

import {
  updateReservationPayment,
  updateReservationStatus,
} from "@/app/actions/reservations";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getCurrentProfile } from "@/lib/auth";
import {
  RESERVATION_STATUSES,
  STATUS_FLOW,
  currency,
  formatDateTime,
  formatStay,
  getPaymentStatusMeta,
  getStatusMeta,
  nightsBetween,
  todayISO,
  type ReservationStatus,
} from "@/lib/resort";

export const dynamic = "force-dynamic";

type ActivityRow = {
  id: string;
  action: string;
  notes: string | null;
  created_at: string;
};

type AdminReservationRow = {
  id: string;
  reservation_code: string;
  status: ReservationStatus;
  check_in: string;
  check_out: string;
  guest_count: number;
  total_amount: number;
  payment_status: string;
  special_requests: string | null;
  created_at: string;
  room_type: { name: string | null } | null;
  customer: {
    full_name: string | null;
    email: string | null;
    phone: string | null;
  } | null;
  activity: ActivityRow[] | null;
};

const actionLabels: Record<ReservationStatus, string> = {
  pending: "Move to pending",
  confirmed: "Confirm",
  checked_in: "Check in",
  completed: "Complete",
  cancelled: "Cancel",
};

const PAGE_SIZE = 30;

export default async function AdminReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  const { supabase, user, role } = await getCurrentProfile();

  if (!user) {
    redirect("/auth/login");
  }

  if (!supabase || role !== "admin") {
    redirect("/protected");
  }

  const { status, q, page: rawPage } = await searchParams;
  const searchQuery = (q ?? "").trim();
  const filter = RESERVATION_STATUSES.includes(status as ReservationStatus)
    ? (status as ReservationStatus)
    : null;
  const parsedPage = Number(rawPage);
  const currentPage =
    Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const today = todayISO();

  // Fetch exact status counts in parallel + paginated/filtered rows.
  const countPromises = RESERVATION_STATUSES.map(async (item) => {
    const { count } = await supabase
      .from("reservations")
      .select("id", { count: "exact", head: true })
      .eq("status", item);
    return [item, count ?? 0] as const;
  });

  const arrivalsTodayPromise = supabase
    .from("reservations")
    .select("id", { count: "exact", head: true })
    .eq("status", "confirmed")
    .eq("check_in", today);

  // When searching, paginate across batches to match code/guest/room reliably; otherwise use direct SQL range.
  let matchedRows: AdminReservationRow[] = [];
  let totalMatching = 0;
  let queryError: { message: string } | null = null;

  if (searchQuery) {
    const lowerQ = searchQuery.toLowerCase();
    const collected: AdminReservationRow[] = [];
    for (let offset = 0; offset < 20_000; offset += 1000) {
      let query = supabase
        .from("reservations")
        .select(
          "id,reservation_code,status,check_in,check_out,guest_count,total_amount,payment_status,special_requests,created_at,room_type:room_types(name),customer:profiles(full_name,email,phone),activity:reservation_activity(id,action,notes,created_at)",
        )
        .order("check_in", { ascending: false })
        .range(offset, offset + 999);

      if (filter) {
        query = query.eq("status", filter);
      }

      const { data, error } = await query;
      if (error) {
        queryError = error;
        break;
      }

      const batch = (data ?? []) as unknown as AdminReservationRow[];
      for (const row of batch) {
        const haystack = [
          row.reservation_code,
          row.customer?.full_name ?? "",
          row.customer?.email ?? "",
          row.customer?.phone ?? "",
          row.room_type?.name ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (haystack.includes(lowerQ)) {
          collected.push(row);
        }
      }
      if (batch.length < 1000) break;
    }
    totalMatching = collected.length;
    const start = (currentPage - 1) * PAGE_SIZE;
    matchedRows = collected.slice(start, start + PAGE_SIZE);
  } else {
    const from = (currentPage - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    let query = supabase
      .from("reservations")
      .select(
        "id,reservation_code,status,check_in,check_out,guest_count,total_amount,payment_status,special_requests,created_at,room_type:room_types(name),customer:profiles(full_name,email,phone),activity:reservation_activity(id,action,notes,created_at)",
        { count: "exact" },
      )
      .order("check_in", { ascending: false })
      .range(from, to);

    if (filter) {
      query = query.eq("status", filter);
    }

    const { data, count, error } = await query;
    if (error) queryError = error;
    matchedRows = (data ?? []) as unknown as AdminReservationRow[];
    totalMatching = count ?? matchedRows.length;
  }

  const [countEntries, arrivalsResult] = await Promise.all([
    Promise.all(countPromises),
    arrivalsTodayPromise,
  ]);

  const statusCounts = new Map<ReservationStatus, number>(countEntries);
  const totalAll = countEntries.reduce((sum, [, count]) => sum + count, 0);
  const pendingCount = statusCounts.get("pending") ?? 0;
  const arrivalsTodayCount = arrivalsResult.count ?? 0;
  const checkedInCount = statusCounts.get("checked_in") ?? 0;
  const totalPages = Math.max(Math.ceil(totalMatching / PAGE_SIZE), 1);

  function pageHref(targetPage: number) {
    const params = new URLSearchParams();
    if (filter) params.set("status", filter);
    if (searchQuery) params.set("q", searchQuery);
    if (targetPage > 1) params.set("page", String(targetPage));
    const qs = params.toString();
    return qs ? `/protected/reservations?${qs}` : "/protected/reservations";
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">
            <ShieldCheck className="h-4 w-4" /> Admin
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            Reservation queue
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Confirm requests, check guests in, track payments, and close stays.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/protected/rooms">Manage rooms</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/protected/reports">Open BI reports</Link>
          </Button>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <Card className="border-border/60">
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Pending review
            </p>
            <p className="mt-2 text-2xl font-semibold">
              {pendingCount.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Confirmed arrivals today
            </p>
            <p className="mt-2 text-2xl font-semibold">
              {arrivalsTodayCount.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Currently checked in
            </p>
            <p className="mt-2 text-2xl font-semibold">
              {checkedInCount.toLocaleString()}
            </p>
          </CardContent>
        </Card>
      </section>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2 text-sm">
          <Link
            href={
              searchQuery
                ? `/protected/reservations?q=${encodeURIComponent(searchQuery)}`
                : "/protected/reservations"
            }
            className={`rounded-full border px-3 py-1 ${
              filter
                ? "border-border/60 text-muted-foreground"
                : "bg-secondary font-medium"
            }`}
          >
            All ({totalAll.toLocaleString()})
          </Link>
          {RESERVATION_STATUSES.map((item) => {
            const params = new URLSearchParams({ status: item });
            if (searchQuery) params.set("q", searchQuery);
            return (
              <Link
                key={item}
                href={`/protected/reservations?${params.toString()}`}
                className={`rounded-full border px-3 py-1 ${
                  filter === item
                    ? "bg-secondary font-medium"
                    : "border-border/60 text-muted-foreground"
                }`}
              >
                {getStatusMeta(item).label} (
                {(statusCounts.get(item) ?? 0).toLocaleString()})
              </Link>
            );
          })}
        </div>

        <form
          action="/protected/reservations"
          method="get"
          className="flex items-center gap-2"
        >
          {filter ? <input type="hidden" name="status" value={filter} /> : null}
          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              name="q"
              defaultValue={searchQuery}
              placeholder="Code, guest, or room..."
              className="pl-8"
            />
          </div>
          <Button type="submit" size="sm" variant="outline">
            Filter
          </Button>
        </form>
      </div>

      <Card className="border-border/60">
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-xl">
            {filter
              ? `${getStatusMeta(filter).label} reservations`
              : "All reservations"}
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Page {currentPage} of {totalPages} ({totalMatching.toLocaleString()}{" "}
            matching)
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {queryError ? (
            <div className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
              Could not load reservations. Refresh the page or try again later.
            </div>
          ) : null}

          {!queryError && matchedRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No reservations match this filter.
            </p>
          ) : null}

          {matchedRows.map((row) => {
            const meta = getStatusMeta(row.status);
            const paymentMeta = getPaymentStatusMeta(row.payment_status);
            const nextStatuses = STATUS_FLOW[row.status] ?? [];
            const nights = nightsBetween(row.check_in, row.check_out);
            const latestActivity = [...(row.activity ?? [])].sort((a, b) =>
              b.created_at.localeCompare(a.created_at),
            )[0];

            return (
              <div
                key={row.id}
                className="rounded-2xl border border-border/60 p-4"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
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
                      {row.room_type?.name ?? "Room type"} ·{" "}
                      {row.customer?.full_name ||
                        row.customer?.email ||
                        "Guest"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {formatStay(row.check_in, row.check_out)} ({nights} night
                      {nights === 1 ? "" : "s"}) · {row.guest_count} guest
                      {row.guest_count === 1 ? "" : "s"} ·{" "}
                      {currency.format(Number(row.total_amount))}
                    </p>
                    {row.customer?.email || row.customer?.phone ? (
                      <p className="text-xs text-muted-foreground">
                        Contact:{" "}
                        {[row.customer?.email, row.customer?.phone]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                    {row.special_requests ? (
                      <p className="text-xs text-muted-foreground">
                        Request: {row.special_requests}
                      </p>
                    ) : null}
                    {latestActivity ? (
                      <p className="text-xs text-muted-foreground">
                        Last audit:{" "}
                        <span className="font-mono">
                          {latestActivity.action}
                        </span>{" "}
                        · {formatDateTime(latestActivity.created_at)}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {row.status !== "cancelled" &&
                    row.payment_status !== "paid" ? (
                      <form action={updateReservationPayment}>
                        <input
                          type="hidden"
                          name="reservation_id"
                          value={row.id}
                        />
                        <input
                          type="hidden"
                          name="payment_status"
                          value="paid"
                        />
                        <Button type="submit" size="sm" variant="secondary">
                          Mark paid
                        </Button>
                      </form>
                    ) : null}

                    {nextStatuses.length === 0 ? (
                      <span className="text-xs text-muted-foreground">
                        Final status
                      </span>
                    ) : (
                      nextStatuses.map((next) => (
                        <form key={next} action={updateReservationStatus}>
                          <input
                            type="hidden"
                            name="reservation_id"
                            value={row.id}
                          />
                          <input type="hidden" name="status" value={next} />
                          <Button
                            type="submit"
                            size="sm"
                            variant={
                              next === "cancelled" ? "outline" : "default"
                            }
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

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border/60 pt-4 text-sm">
              <Button
                asChild
                size="sm"
                variant="outline"
                disabled={currentPage <= 1}
              >
                <Link
                  href={pageHref(Math.max(currentPage - 1, 1))}
                  aria-disabled={currentPage <= 1}
                  className={
                    currentPage <= 1 ? "pointer-events-none opacity-50" : ""
                  }
                >
                  Previous
                </Link>
              </Button>
              <span className="text-xs text-muted-foreground">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, totalMatching)} of{" "}
                {totalMatching.toLocaleString()}
              </span>
              <Button
                asChild
                size="sm"
                variant="outline"
                disabled={currentPage >= totalPages}
              >
                <Link
                  href={pageHref(Math.min(currentPage + 1, totalPages))}
                  aria-disabled={currentPage >= totalPages}
                  className={
                    currentPage >= totalPages
                      ? "pointer-events-none opacity-50"
                      : ""
                  }
                >
                  Next
                </Link>
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
