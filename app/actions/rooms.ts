"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/auth";

export type RoomActionState = {
  status: "idle" | "error" | "success";
  message: string;
};

function readString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function saveRoomType(
  _previous: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const { supabase, user, role } = await getCurrentProfile();

  if (!supabase || !user || role !== "admin") {
    return { status: "error", message: "Admin access is required." };
  }

  const id = readString(formData, "id");
  const name = readString(formData, "name");
  const slugInput = readString(formData, "slug");
  const imageUrl = readString(formData, "image_url");
  const description = readString(formData, "description");
  const basePrice = Number(readString(formData, "base_price"));
  const baseCapacity = Number(readString(formData, "base_capacity"));
  const maxCapacity = Number(readString(formData, "max_capacity"));
  const quantity = Number(readString(formData, "quantity"));
  const amenitiesRaw = readString(formData, "amenities");
  const isActive = formData.get("is_active") === "on";

  if (!name) {
    return { status: "error", message: "Room name is required." };
  }

  const slug = slugify(slugInput || name);
  if (!slug) {
    return { status: "error", message: "Provide a valid slug or room name." };
  }

  if (!Number.isFinite(basePrice) || basePrice < 0) {
    return { status: "error", message: "Base price must be zero or higher." };
  }

  if (!Number.isInteger(baseCapacity) || baseCapacity < 1) {
    return { status: "error", message: "Base capacity must be at least 1." };
  }

  if (!Number.isInteger(maxCapacity) || maxCapacity < baseCapacity) {
    return {
      status: "error",
      message: "Max capacity must be greater than or equal to base capacity.",
    };
  }

  if (!Number.isInteger(quantity) || quantity < 0) {
    return { status: "error", message: "Quantity must be zero or higher." };
  }

  const amenities = amenitiesRaw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const payload = {
    name,
    slug,
    image_url: imageUrl || null,
    description: description || null,
    base_price: basePrice,
    base_capacity: baseCapacity,
    max_capacity: maxCapacity,
    quantity,
    amenities,
    is_active: isActive,
  };

  let { error } = id
    ? await supabase.from("room_types").update(payload).eq("id", id)
    : await supabase.from("room_types").insert(payload);

  if (error?.message?.includes("image_url")) {
    const { image_url: _omitted, ...legacyPayload } = payload;
    void _omitted;
    const retry = id
      ? await supabase.from("room_types").update(legacyPayload).eq("id", id)
      : await supabase.from("room_types").insert(legacyPayload);
    error = retry.error;
  }

  if (error) {
    return { status: "error", message: error.message };
  }

  revalidatePath("/");
  revalidatePath("/rooms");
  revalidatePath("/reserve");
  revalidatePath("/protected/rooms");
  revalidatePath("/protected/reports");

  return {
    status: "success",
    message: id ? `Updated ${name}.` : `Added ${name}.`,
  };
}

export async function toggleRoomTypeActive(formData: FormData) {
  const { supabase, user, role } = await getCurrentProfile();
  if (!supabase || !user || role !== "admin") {
    return;
  }

  const id = readString(formData, "id");
  const nextActive = readString(formData, "next_active") === "true";

  if (!id) return;

  await supabase
    .from("room_types")
    .update({ is_active: nextActive })
    .eq("id", id);

  revalidatePath("/");
  revalidatePath("/rooms");
  revalidatePath("/reserve");
  revalidatePath("/protected/rooms");
  revalidatePath("/protected/reports");
}
