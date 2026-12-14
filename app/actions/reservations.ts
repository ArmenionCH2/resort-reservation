"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/auth";
import { fetchRoomAvailability } from "@/lib/availability";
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
  type PaymentStatus,
  type ReservationStatus,
} from "@/lib/resort";

export type ReservationFormState = {
  status: "idle" | "error" | "success";
  message: string;
  code?: string;
};

export type ProfileFormState = {
  status: "idle" | "error" | "success";
  message: string;
};

function readString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function createReservation(
  _previous: ReservationFormState,
  formData: FormData,
): Promise<ReservationFormState> {
  const { supabase, user, fullName } = await getCurrentProfile();

  if (!supabase || !user) {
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
    return {
      status: "error",
      message: "Choose a valid check-in and check-out date.",
    };
  }

  if (checkIn < todayISO()) {
    return {
      status: "error",
      message: "The check-in date cannot be in the past.",
    };
  }

  if (checkOut <= checkIn) {
    return {
      status: "error",
      message: "The check-out date must be after check-in.",
    };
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

  // Prefer the security-definer RPC so availability checks all guests' bookings without exposing PII.
  const availabilityMap = await fetchRoomAvailability(
    supabase,
    checkIn,
    checkOut,
  );
  const rpcAvailability = availabilityMap?.get(roomTypeId);

  if (rpcAvailability) {
    if (rpcAvailability.available_units <= 0) {
      return {
        status: "error",
        message: `${roomType.name} is fully booked for those dates. Choose other dates or another room type.`,
      };
    }
  } else {
    const { count, error: countError } = await supabase
      .from("reservations")
      .select("id", { count: "exact", head: true })
      .eq("room_type_id", roomTypeId)
      .in("status", ACTIVE_RESERVATION_STATUSES)
      .lt("check_in", checkOut)
      .gt("check_out", checkIn);

    if (countError) {
      return {
        status: "error",
        message: "Could not check availability. Try again.",
      };
    }

    if ((count ?? 0) >= (roomType.quantity ?? 0)) {
      return {
        status: "error",
        message: `${roomType.name} is fully booked for those dates. Choose other dates or another room type.`,
      };
    }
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
      payment_status: "pending" satisfies PaymentStatus,
    })
    .select("id, reservation_code")
    .single();

  if (insertError || !created) {
    return {
      status: "error",
      message:
        insertError?.message ?? "Could not save the reservation. Try again.",
    };
  }

  // Best-effort audit log entry (ignored if live DB hasn't applied the customer insert policy yet).
  await supabase.from("reservation_activity").insert({
    reservation_id: created.id as string,
    action: "created -> pending",
    notes: "Reservation request submitted online.",
    created_by: user.id,
  });

  if (user.email) {
    const email = reservationCreatedEmail({
      guestName:
        fullName ||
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

  revalidatePath("/rooms");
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

  if (!supabase || !user || role !== "admin") {
    return;
  }

  const reservationId = readString(formData, "reservation_id");
  const nextStatus = readString(formData, "status") as ReservationStatus;
  const noteInput = readString(formData, "notes");

  if (!reservationId || !(nextStatus in STATUS_FLOW)) {
    return;
  }

  const { data: current } = await supabase
    .from("reservations")
    .select(
      "status,reservation_code,check_in,check_out,guest_count,total_amount,payment_status,room_type:room_types(name),customer:profiles(full_name,email)",
    )
    .eq("id", reservationId)
    .maybeSingle();

  const currentStatus = current?.status as ReservationStatus | undefined;

  if (
    !current ||
    !currentStatus ||
    !STATUS_FLOW[currentStatus]?.includes(nextStatus)
  ) {
    return;
  }

  const nextPaymentStatus: PaymentStatus | undefined =
    nextStatus === "cancelled"
      ? current.payment_status === "paid"
        ? "refunded"
        : "not_required"
      : nextStatus === "completed" || nextStatus === "checked_in"
        ? "paid"
        : undefined;

  const { error } = await supabase
    .from("reservations")
    .update({
      status: nextStatus,
      ...(nextPaymentStatus ? { payment_status: nextPaymentStatus } : {}),
    })
    .eq("id", reservationId);

  if (error) {
    return;
  }

  await supabase.from("reservation_activity").insert({
    reservation_id: reservationId,
    action: `${currentStatus} -> ${nextStatus}`,
    notes: noteInput || "Status updated from the admin dashboard.",
    created_by: user.id,
  });

  const customer = current.customer as unknown as {
    full_name: string | null;
    email: string | null;
  } | null;
  const roomType = current.room_type as unknown as { name: string | null } | null;

  if (customer?.email) {
    const email = reservationStatusEmail(
      nextStatus as "confirmed" | "checked_in" | "completed" | "cancelled",
      {
        guestName: customer.full_name || "Guest",
        code: current.reservation_code as string,
        roomType: roomType?.name ?? "Room type",
        checkIn: current.check_in as string,
        checkOut: current.check_out as string,
        guests: Number(current.guest_count),
        total: Number(current.total_amount),
      },
    );

    await sendEmail({ to: customer.email, ...email });
  }

  revalidatePath("/rooms");
  revalidatePath("/protected");
  revalidatePath("/protected/reservations");
  revalidatePath("/protected/reports");
}

export async function updateReservationPayment(formData: FormData) {
  const { supabase, user, role } = await getCurrentProfile();

  if (!supabase || !user || role !== "admin") {
    return;
  }

  const reservationId = readString(formData, "reservation_id");
  const paymentStatus = readString(formData, "payment_status") as PaymentStatus;
  const allowed: PaymentStatus[] = [
    "pending",
    "paid",
    "refunded",
    "failed",
    "not_required",
  ];

  if (!reservationId || !allowed.includes(paymentStatus)) {
    return;
  }

  const { error } = await supabase
    .from("reservations")
    .update({ payment_status: paymentStatus })
    .eq("id", reservationId);

  if (error) {
    return;
  }

  await supabase.from("reservation_activity").insert({
    reservation_id: reservationId,
    action: `payment -> ${paymentStatus}`,
    notes: "Payment status updated by admin.",
    created_by: user.id,
  });

  revalidatePath("/protected");
  revalidatePath("/protected/reservations");
  revalidatePath("/protected/reports");
}

export async function cancelOwnReservation(formData: FormData) {
  const { supabase, user } = await getCurrentProfile();

  if (!supabase || !user) {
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

  const { error } = await supabase
    .from("reservations")
    .update({ status: "cancelled" satisfies ReservationStatus })
    .eq("id", reservationId)
    .eq("customer_id", user.id);

  if (error) {
    return;
  }

  await supabase.from("reservation_activity").insert({
    reservation_id: reservationId,
    action: `${status} -> cancelled`,
    notes: "Cancelled by guest from dashboard.",
    created_by: user.id,
  });

  revalidatePath("/rooms");
  revalidatePath("/protected");
  revalidatePath("/protected/reservations");
  revalidatePath("/protected/reports");
}

export async function updateOwnProfile(
  _previous: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const { supabase, user } = await getCurrentProfile();

  if (!supabase || !user) {
    return { status: "error", message: "Please sign in first." };
  }

  const fullName = readString(formData, "full_name");
  const phone = readString(formData, "phone");

  if (!fullName) {
    return { status: "error", message: "Full name cannot be empty." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      phone: phone || null,
    })
    .eq("id", user.id);

  if (error) {
    return { status: "error", message: error.message };
  }

  revalidatePath("/protected");
  revalidatePath("/reserve");

  return { status: "success", message: "Profile updated." };
}
