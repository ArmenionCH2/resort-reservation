"use client";

import { useActionState, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import {
  createReservation,
  type ReservationFormState,
} from "@/app/actions/reservations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDaysISO, currency, nightsBetween, todayISO } from "@/lib/resort";

const initialState: ReservationFormState = { status: "idle", message: "" };

export type RoomTypeOption = {
  id: string;
  name: string;
  image_url: string | null;
  base_price: number;
  base_capacity: number;
  max_capacity: number;
  quantity: number;
};

export function ReservationForm({
  rooms,
  defaultRoomId,
  defaultCheckIn,
  defaultCheckOut,
  defaultGuests,
}: {
  rooms: RoomTypeOption[];
  defaultRoomId?: string;
  defaultCheckIn?: string;
  defaultCheckOut?: string;
  defaultGuests?: number;
}) {
  const [state, formAction, isPending] = useActionState(
    createReservation,
    initialState,
  );

  const today = todayISO();
  const initialRoomId =
    defaultRoomId && rooms.some((room) => room.id === defaultRoomId)
      ? defaultRoomId
      : (rooms[0]?.id ?? "");
  const initialRoom =
    rooms.find((item) => item.id === initialRoomId) ?? rooms[0];
  const safeDefaultCheckIn =
    defaultCheckIn && defaultCheckIn >= today ? defaultCheckIn : today;
  const safeDefaultCheckOut =
    defaultCheckOut && defaultCheckOut > safeDefaultCheckIn
      ? defaultCheckOut
      : addDaysISO(safeDefaultCheckIn, 1);

  const [roomTypeId, setRoomTypeId] = useState(initialRoomId);
  const [checkIn, setCheckIn] = useState(safeDefaultCheckIn);
  const [checkOut, setCheckOut] = useState(safeDefaultCheckOut);
  const [guestCount, setGuestCount] = useState(
    defaultGuests && initialRoom
      ? Math.min(Math.max(defaultGuests, 1), initialRoom.max_capacity)
      : 1,
  );

  const room = rooms.find((item) => item.id === roomTypeId) ?? rooms[0];
  const nights = nightsBetween(checkIn, checkOut);
  const estimate = useMemo(
    () => (room ? nights * Number(room.base_price) : 0),
    [room, nights],
  );

  if (state.status === "success") {
    return (
      <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-6">
        <h2 className="text-xl font-semibold text-emerald-800 dark:text-emerald-200">
          Reservation request sent
        </h2>
        <p className="mt-2 text-sm text-emerald-900/80 dark:text-emerald-100/80">
          {state.message}
        </p>
        {state.code ? (
          <p className="mt-4 text-sm">
            Your reservation code:{" "}
            <span className="rounded bg-background px-2 py-1 font-mono text-base font-semibold">
              {state.code}
            </span>
          </p>
        ) : null}
        <p className="mt-3 text-sm text-emerald-900/80 dark:text-emerald-100/80">
          The admin team reviews the request. Pay at the resort when you check
          in.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/protected">See my reservations</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/rooms">Book another stay</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-2">
        <Label htmlFor="room_type_id">Room type</Label>
        <select
          id="room_type_id"
          name="room_type_id"
          value={roomTypeId}
          onChange={(event) => {
            const nextId = event.target.value;
            setRoomTypeId(nextId);
            const nextRoom = rooms.find((item) => item.id === nextId);
            if (nextRoom && guestCount > nextRoom.max_capacity) {
              setGuestCount(nextRoom.max_capacity);
            }
          }}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          required
        >
          {rooms.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} - {currency.format(Number(item.base_price))} / night
            </option>
          ))}
        </select>
        {room ? (
          <div className="space-y-2">
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border/60 bg-secondary">
              <Image
                src={room.image_url || "/images/hero.png"}
                alt={room.name}
                fill
                sizes="(max-width: 768px) 100vw, 540px"
                className="object-cover"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Fits {room.base_capacity}-{room.max_capacity} guests ·{" "}
              {room.quantity} unit{room.quantity === 1 ? "" : "s"} in inventory ·
              Breakfast included.
            </p>
          </div>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="check_in">Check-in</Label>
          <Input
            id="check_in"
            name="check_in"
            type="date"
            required
            min={today}
            value={checkIn}
            onChange={(event) => {
              const nextCheckIn = event.target.value;
              setCheckIn(nextCheckIn);
              if (checkOut && checkOut <= nextCheckIn) {
                setCheckOut(addDaysISO(nextCheckIn, 1));
              }
            }}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="check_out">Check-out</Label>
          <Input
            id="check_out"
            name="check_out"
            type="date"
            required
            min={checkIn ? addDaysISO(checkIn, 1) : today}
            value={checkOut}
            onChange={(event) => setCheckOut(event.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-2 sm:max-w-[12rem]">
        <Label htmlFor="guest_count">Guests</Label>
        <Input
          id="guest_count"
          name="guest_count"
          type="number"
          min={1}
          max={room?.max_capacity ?? 1}
          required
          value={guestCount}
          onChange={(event) => setGuestCount(Number(event.target.value))}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="special_requests">Special requests (optional)</Label>
        <textarea
          id="special_requests"
          name="special_requests"
          rows={3}
          maxLength={500}
          placeholder="Early check-in, extra bed, airport transfer..."
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </div>

      <div className="flex items-center justify-between rounded-xl bg-secondary p-4">
        <div className="text-sm">
          <p className="font-medium">
            {nights > 0 && room
              ? `${currency.format(Number(room.base_price))} × ${nights} night${nights === 1 ? "" : "s"}`
              : "Select your dates"}
          </p>
          <p className="text-xs text-muted-foreground">
            Payment is settled at the resort on check-in.
          </p>
        </div>
        <p className="text-xl font-semibold">
          {estimate > 0 ? currency.format(estimate) : "—"}
        </p>
      </div>

      {state.status === "error" ? (
        <p className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300">
          {state.message}
        </p>
      ) : null}

      <Button type="submit" className="w-full" disabled={isPending || !room}>
        {isPending ? "Sending request..." : "Send reservation request"}
      </Button>
    </form>
  );
}
