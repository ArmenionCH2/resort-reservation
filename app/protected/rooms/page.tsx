import Link from "next/link";
import { redirect } from "next/navigation";
import { BedDouble } from "lucide-react";

import {
  AdminRoomManager,
  type AdminRoomRow,
} from "@/components/admin-room-manager";
import { Button } from "@/components/ui/button";
import { getCurrentProfile } from "@/lib/auth";
import { fetchRoomTypes } from "@/lib/rooms";

export const dynamic = "force-dynamic";

export default async function AdminRoomsPage() {
  const { supabase, user, role } = await getCurrentProfile();

  if (!user) {
    redirect("/auth/login");
  }

  if (!supabase || role !== "admin") {
    redirect("/protected");
  }

  const { rooms: roomRecords, error } = await fetchRoomTypes(supabase, {
    includeInactive: true,
  });

  const rooms = roomRecords as AdminRoomRow[];
  const totalUnits = rooms
    .filter((room) => room.is_active)
    .reduce((sum, room) => sum + Number(room.quantity), 0);

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">
            <BedDouble className="h-4 w-4" /> Room inventory
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            Manage room types and rates
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rooms.length} room type{rooms.length === 1 ? "" : "s"} configured ·{" "}
            {totalUnits} active bookable unit{totalUnits === 1 ? "" : "s"}.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/protected/reservations">Reservations</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/protected/reports">BI Reports</Link>
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
          Could not load room types. Refresh the page or verify your database schema.
        </div>
      ) : (
        <AdminRoomManager rooms={rooms} />
      )}
    </div>
  );
}
