import type { SupabaseClient } from "@supabase/supabase-js";

import { parseISODate } from "@/lib/resort";

export type RoomAvailability = {
  room_type_id: string;
  total_units: number;
  booked_units: number;
  available_units: number;
};

/**
 * Fetches per-room-type availability for a requested stay window via the
 * `get_room_availability` Postgres RPC. Returns `null` if dates are missing/invalid
 * or if the RPC has not yet been deployed to the Supabase instance.
 */
export async function fetchRoomAvailability(
  supabase: SupabaseClient | null,
  checkIn?: string,
  checkOut?: string,
): Promise<Map<string, RoomAvailability> | null> {
  if (!supabase || !checkIn || !checkOut) return null;
  if (!parseISODate(checkIn) || !parseISODate(checkOut) || checkOut <= checkIn) {
    return null;
  }

  const { data, error } = await supabase.rpc("get_room_availability", {
    p_check_in: checkIn,
    p_check_out: checkOut,
  });

  if (error || !Array.isArray(data)) {
    return null;
  }

  const map = new Map<string, RoomAvailability>();
  for (const row of data as RoomAvailability[]) {
    map.set(row.room_type_id, row);
  }
  return map;
}
