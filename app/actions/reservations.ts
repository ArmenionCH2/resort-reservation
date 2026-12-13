"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/auth";
import {
  reservationCreatedEmail,
  reservationStatusEmail,
  sendEmail,
} from "@/lib/email";
import {
  ACTIVE_RESERVATION_STATUSES,
  STATUS_FLOW,
  nightsBetween,
  parseISODate,
  todayISO,
  type ReservationStatus,
} from "@/lib/resort";

export type ReservationFormState = {
  status: "idle" | "error" | "success";
  message: string;
  code?: string;
};

function readString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function createReservation(
  _previous: ReservationFormState,
  formData: FormData,
): Promise<ReservationFormState> {
  const { supabase, user } = await getCurrentProfile();

  if (!user) {
    return {
      status: "error",
      message: "Please sign in before you send a reservation.",
    };
  }

  const roomTypeId = readString(formData, "room_type_id");
  const checkIn = readString(formData, "check_in");
  const checkOut = readString(formData, "check_out");
  const specialRequests = readString(formData, "special_requests");
  const guestCount = Number(readString(formData, "guest_count"));

  if (!roomTypeId) {
    return { status: "error", message: "Choose a room type." };
  }

  if (!parseISODate(checkIn) || !parseISODate(checkOut)) {
    return { status: "error", message: "Choose a valid check-in and check-out date." };
  }

  if (checkIn < todayISO()) {
    return { status: "error", message: "The check-in date cannot be in the past." };
  }

  if (checkOut <= checkIn) {
    return { status: "error", message: "The check-out date must be after check-in." };
  }

  if (!Number.isInteger(guestCount) || guestCount < 1) {
    return { status: "error", message: "Enter at least one guest." };
  }

  const { data: roomType, error: roomError } = await supabase
    .from("room_types")
    .select("id, name, base_price, max_capacity, quantity, is_active")
    .eq("id", roomTypeId)
    .maybeSingle();

  if (roomError || !roomType || !roomType.is_active) {
    return { status: "error", message: "That room type is not available." };
  }

  if (guestCount > roomType.max_capacity) {
    return {
      status: "error",
      message: `${roomType.name} allows up to ${roomType.max_capacity} guests.`,
    };
  }

  // Availability: count active reservations that overlap the requested stay.
  const { count, error: countError } = await supabase
    .from("reservations")
    .select("id", { count: "exact", head: true })
    .eq("room_type_id", roomTypeId)
    .in("status", ACTIVE_RESERVATION_STATUSES)
    .lt("check_in", checkOut)
    .gt("check_out", checkIn);

  if (countError) {
    return { status: "error", message: "Could not check availability. Try again." };
  }

  if ((count ?? 0) >= (roomType.quantity ?? 0)) {
    return {
      status: "error",
      message: `${roomType.name} is fully booked for those dates. Choose other dates or another room type.`,
    };
  }

  const nights = nightsBetween(checkIn, checkOut);
  const totalAmount = nights * Number(roomType.base_price);

  const { data: created, error: insertError } = await supabase
    .from("reservations")
    .insert({
      customer_id: user.id,
      room_type_id: roomTypeId,
      check_in: checkIn,
      check_out: checkOut,
      guest_count: guestCount,
      total_amount: totalAmount,
      special_requests: specialRequests || null,
      status: "pending" satisfies ReservationStatus,
      payment_method: "pay-at-resort",
      payment_status: "pending",
    })
    .select("reservation_code")
    .single();

  if (insertError || !created) {
    return {
      status: "error",
      message: insertError?.message ?? "Could not save the reservation. Try again.",
    };
  }

  if (user.email) {
    const email = reservationCreatedEmail({
      guestName:
        (user.user_metadata?.full_name as string | undefined) ||
        user.email.split("@")[0],
      code: created.reservation_code as string,
      roomType: roomType.name as string,
      checkIn,
      checkOut,
      guests: guestCount,
      total: totalAmount,
    });

    await sendEmail({ to: user.email, ...email });
  }

  revalidatePath("/protected");
  revalidatePath("/protected/reservations");
  revalidatePath("/protected/reports");

  return {
    status: "success",
    message: `Reservation request sent for ${roomType.name}.`,
    code: created.reservation_code as string,
  };
}

export async function updateReservationStatus(formData: FormData) {
  const { supabase, user, role } = await getCurrentProfile();

  if (!user || role !== "admin") {
    return;
  }

  const reservationId = readString(formData, "reservation_id");
  const nextStatus = readString(formData, "status") as ReservationStatus;

  if (!reservationId || !(nextStatus in STATUS_FLOW)) {
    return;
  }

  const { data: current } = await supabase
    .from("reservations")
    .select(
      "status,reservation_code,check_in,check_out,guest_count,total_amount,room_type:room_types(name),customer:profiles(full_name,email)",
    )
    .eq("id", reservationId)
    .maybeSingle();

  const currentStatus = current?.status as ReservationStatus | undefined;

  if (!current || !currentStatus || !STATUS_FLOW[currentStatus]?.includes(nextStatus)) {
    return;
  }

  const record = current;

  const { error } = await supabase
    .from("reservations")
    .update({
      status: nextStatus,
      payment_status:
        nextStatus === "cancelled"
          ? "refunded"
          : nextStatus === "completed" || nextStatus === "checked_in"
            ? "paid"
            : undefined,
    })
    .eq("id", reservationId);

  if (error) {
    return;
  }

  await supabase.from("reservation_activity").insert({
    reservation_id: reservationId,
    action: `${currentStatus} -> ${nextStatus}`,
    notes: "Status updated from the admin dashboard.",
    created_by: user.id,
  });

  const customer = record.customer as unknown as {
    full_name: string | null;
    email: string | null;
  } | null;
  const roomType = record.room_type as unknown as { name: string | null } | null;

  if (customer?.email) {
    const email = reservationStatusEmail(
      nextStatus as "confirmed" | "checked_in" | "completed" | "cancelled",
      {
        guestName: customer.full_name || "Guest",
        code: record.reservation_code as string,
        roomType: roomType?.name ?? "Room type",
        checkIn: record.check_in as string,
        checkOut: record.check_out as string,
        guests: Number(record.guest_count),
        total: Number(record.total_amount),
      },
    );

    await sendEmail({ to: customer.email, ...email });
  }

  revalidatePath("/protected");
  revalidatePath("/protected/reservations");
  revalidatePath("/protected/reports");
}

export async function cancelOwnReservation(formData: FormData) {
  const { supabase, user } = await getCurrentProfile();

  if (!user) {
    return;
  }

  const reservationId = readString(formData, "reservation_id");
  if (!reservationId) return;

  const { data: current } = await supabase
    .from("reservations")
    .select("status")
    .eq("id", reservationId)
    .eq("customer_id", user.id)
    .maybeSingle();

  const status = current?.status as ReservationStatus | undefined;
  if (!status || !STATUS_FLOW[status]?.includes("cancelled")) {
    return;
  }

  await supabase
    .from("reservations")
    .update({ status: "cancelled" satisfies ReservationStatus })
    .eq("id", reservationId)
    .eq("customer_id", user.id);

  revalidatePath("/protected");
  revalidatePath("/protected/reports");
}
