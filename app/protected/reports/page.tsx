import Link from "next/link";
import { redirect } from "next/navigation";
import { ChartNoAxesCombined } from "lucide-react";

import {
  BiReportsConsole,
  type BiFactRow,
  type BiRoomType,
} from "@/components/bi-reports-console";
import { Button } from "@/components/ui/button";
import { getCurrentProfile } from "@/lib/auth";
import type { ReservationStatus } from "@/lib/resort";

export const dynamic = "force-dynamic";

type RawReservationRow = {
  id: string;
  reservation_code: string;
  status: ReservationStatus;
  payment_status: string;
  check_in: string;
  check_out: string;
  guest_count: number;
  total_amount: number;
  room_type_id: string;
  room_type: { name: string | null } | null;
  customer: { full_name: string | null; email: string | null } | null;
};

export default async function ReportsPage() {
  const { supabase, user, role } = await getCurrentProfile();

  if (!user) {
    redirect("/auth/login");
  }

  if (!supabase || role !== "admin") {
    redirect("/protected");
  }

  const { data: roomData, error: roomError } = await supabase
    .from("room_types")
    .select("id,name,slug,quantity,base_price,is_active")
    .order("base_price", { ascending: true });

  // Paginate past PostgREST's 1,000-row limit so multi-year BI totals remain exact.
  const allRows: RawReservationRow[] = [];
  let resError: { message: string } | null = null;
  const pageSize = 1000;

  for (let offset = 0; offset < 20_000; offset += pageSize) {
    const { data, error } = await supabase
      .from("reservations")
      .select(
        "id,reservation_code,status,payment_status,check_in,check_out,guest_count,total_amount,room_type_id,room_type:room_types(name),customer:profiles(full_name,email)",
      )
      .order("check_in", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) {
      resError = error;
      break;
    }

    const batch = (data ?? []) as unknown as RawReservationRow[];
    allRows.push(...batch);
    if (batch.length < pageSize) break;
  }

  const rooms = (roomData ?? []) as BiRoomType[];

  const facts: BiFactRow[] = allRows.map((row) => ({
    id: row.id,
    reservation_code: row.reservation_code,
    status: row.status,
    payment_status: row.payment_status,
    check_in: row.check_in,
    check_out: row.check_out,
    guest_count: row.guest_count,
    total_amount: Number(row.total_amount),
    room_type_id: row.room_type_id,
    room_type_name: row.room_type?.name ?? "Room type",
    customer_name:
      row.customer?.full_name || row.customer?.email || "Guest",
  }));

  const error = roomError || resError;

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">
            <ChartNoAxesCombined className="h-4 w-4" /> Operational BI
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            Operations scorecard &amp; analytics
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            KPI scorecards, OLAP slice-and-dice filters, multi-year roll-ups,
            and pivot analysis built directly on your resort database.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/protected/reservations">Manage reservations</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/protected/rooms">Manage rooms</Link>
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
          Could not load BI data. Refresh the page or try again later.
        </div>
      ) : (
        <BiReportsConsole rooms={rooms} facts={facts} />
      )}
    </div>
  );
}
