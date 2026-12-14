import type { SupabaseClient } from "@supabase/supabase-js";

export type RoomTypeRecord = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  base_price: number;
  base_capacity: number;
  max_capacity: number;
  quantity: number;
  amenities: string[] | null;
  is_active: boolean;
};

const DEFAULT_ROOM_IMAGES: Record<string, string> = {
  "garden-deluxe": "/images/rooms/garden-deluxe.jpg",
  "poolside-cabana": "/images/rooms/poolside-cabana.jpg",
  "family-villa": "/images/rooms/family-villa.jpg",
  "barkada-loft": "/images/rooms/barkada-loft.jpg",
  "ocean-view-suite": "/images/rooms/ocean-view-suite.jpg",
  "beachfront-penthouse": "/images/rooms/beachfront-penthouse.jpg",
};

export function resolveRoomImage(
  slug: string | null | undefined,
  imageUrl: string | null | undefined,
) {
  if (imageUrl) return imageUrl;
  if (slug && DEFAULT_ROOM_IMAGES[slug]) return DEFAULT_ROOM_IMAGES[slug];
  return "/images/hero.png";
}

/**
 * Queries `room_types` including `image_url`, falling back cleanly if the
 * `image_url` column has not yet been added to the live database.
 */
export async function fetchRoomTypes(
  supabase: SupabaseClient | null,
  options?: { includeInactive?: boolean },
): Promise<{ rooms: RoomTypeRecord[]; error: { message: string } | null }> {
  if (!supabase) {
    return { rooms: [], error: null };
  }

  const withImageCols =
    "id,slug,name,description,image_url,base_price,base_capacity,max_capacity,quantity,amenities,is_active";
  const withoutImageCols =
    "id,slug,name,description,base_price,base_capacity,max_capacity,quantity,amenities,is_active";

  let query = supabase
    .from("room_types")
    .select(withImageCols)
    .order("base_price", { ascending: true });

  if (!options?.includeInactive) {
    query = query.eq("is_active", true);
  }

  const primary = await query;

  if (!primary.error) {
    const rooms = (primary.data ?? []).map((row) => ({
      ...row,
      image_url: resolveRoomImage(row.slug, row.image_url),
    })) as RoomTypeRecord[];
    return { rooms, error: null };
  }

  if (primary.error.message?.includes("image_url")) {
    let fallbackQuery = supabase
      .from("room_types")
      .select(withoutImageCols)
      .order("base_price", { ascending: true });

    if (!options?.includeInactive) {
      fallbackQuery = fallbackQuery.eq("is_active", true);
    }

    const fallback = await fallbackQuery;
    if (fallback.error) {
      return { rooms: [], error: fallback.error };
    }

    const rooms = (fallback.data ?? []).map((row) => ({
      ...row,
      image_url: resolveRoomImage(row.slug, null),
    })) as RoomTypeRecord[];
    return { rooms, error: null };
  }

  return { rooms: [], error: primary.error };
}
