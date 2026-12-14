"use client";

import { useActionState, useState } from "react";
import Image from "next/image";
import { Plus } from "lucide-react";

import {
  saveRoomType,
  toggleRoomTypeActive,
  type RoomActionState,
} from "@/app/actions/rooms";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { currency } from "@/lib/resort";

export type AdminRoomRow = {
  id: string;
  slug: string;
  name: string;
  image_url: string | null;
  description: string | null;
  base_price: number;
  base_capacity: number;
  max_capacity: number;
  quantity: number;
  amenities: string[] | null;
  is_active: boolean;
};

const initialState: RoomActionState = { status: "idle", message: "" };

function RoomForm({
  room,
  onDone,
}: {
  room?: AdminRoomRow;
  onDone?: () => void;
}) {
  const [state, formAction, isPending] = useActionState(saveRoomType, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {room ? <input type="hidden" name="id" value={room.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor={`name-${room?.id ?? "new"}`}>Room name</Label>
          <Input
            id={`name-${room?.id ?? "new"}`}
            name="name"
            defaultValue={room?.name ?? ""}
            placeholder="Beachfront Cabana"
            required
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`slug-${room?.id ?? "new"}`}>URL slug</Label>
          <Input
            id={`slug-${room?.id ?? "new"}`}
            name="slug"
            defaultValue={room?.slug ?? ""}
            placeholder="beachfront-cabana"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="grid gap-1.5">
          <Label htmlFor={`price-${room?.id ?? "new"}`}>Rate / night (PHP)</Label>
          <Input
            id={`price-${room?.id ?? "new"}`}
            name="base_price"
            type="number"
            min={0}
            step="1"
            defaultValue={room ? Number(room.base_price) : 5000}
            required
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`qty-${room?.id ?? "new"}`}>Units</Label>
          <Input
            id={`qty-${room?.id ?? "new"}`}
            name="quantity"
            type="number"
            min={0}
            defaultValue={room?.quantity ?? 1}
            required
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`base-cap-${room?.id ?? "new"}`}>Base guests</Label>
          <Input
            id={`base-cap-${room?.id ?? "new"}`}
            name="base_capacity"
            type="number"
            min={1}
            defaultValue={room?.base_capacity ?? 2}
            required
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`max-cap-${room?.id ?? "new"}`}>Max guests</Label>
          <Input
            id={`max-cap-${room?.id ?? "new"}`}
            name="max_capacity"
            type="number"
            min={1}
            defaultValue={room?.max_capacity ?? 4}
            required
          />
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`image-${room?.id ?? "new"}`}>
          Photo path or HTTPS URL
        </Label>
        <Input
          id={`image-${room?.id ?? "new"}`}
          name="image_url"
          defaultValue={room?.image_url ?? ""}
          placeholder="/images/rooms/garden-deluxe.jpg"
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`amenities-${room?.id ?? "new"}`}>
          Amenities (comma-separated)
        </Label>
        <Input
          id={`amenities-${room?.id ?? "new"}`}
          name="amenities"
          defaultValue={(room?.amenities ?? []).join(", ")}
          placeholder="Wifi, Breakfast, Pool access"
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`desc-${room?.id ?? "new"}`}>Description</Label>
        <textarea
          id={`desc-${room?.id ?? "new"}`}
          name="description"
          rows={2}
          defaultValue={room?.description ?? ""}
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="is_active"
          defaultChecked={room ? room.is_active : true}
          className="h-4 w-4 rounded border-input"
        />
        <span>Active and visible for guest bookings</span>
      </label>

      {state.status !== "idle" ? (
        <p
          className={`rounded-xl p-3 text-sm ${
            state.status === "error"
              ? "bg-rose-500/10 text-rose-700 dark:text-rose-300"
              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          }`}
        >
          {state.message}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? "Saving..." : room ? "Save changes" : "Create room type"}
        </Button>
        {onDone ? (
          <Button type="button" size="sm" variant="outline" onClick={onDone}>
            Close
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function AdminRoomManager({ rooms }: { rooms: AdminRoomRow[] }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          type="button"
          variant={showCreate ? "outline" : "default"}
          size="sm"
          onClick={() => setShowCreate((prev) => !prev)}
        >
          <Plus className="mr-1.5 h-4 w-4" />
          {showCreate ? "Hide new room form" : "Add room type"}
        </Button>
      </div>

      {showCreate ? (
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-lg">New room type</CardTitle>
          </CardHeader>
          <CardContent>
            <RoomForm onDone={() => setShowCreate(false)} />
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-4">
        {rooms.map((room) => {
          const isEditing = editingId === room.id;

          return (
            <Card key={room.id} className="border-border/60">
              <CardContent className="p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl border border-border/60 bg-secondary sm:w-36">
                      <Image
                        src={room.image_url || "/images/hero.png"}
                        alt={room.name}
                        fill
                        sizes="144px"
                        className="object-cover"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-xl font-semibold">
                          {room.name}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            room.is_active
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {room.is_active ? "Active" : "Paused"}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {currency.format(Number(room.base_price))} / night ·{" "}
                        {room.quantity} unit{room.quantity === 1 ? "" : "s"} ·{" "}
                        {room.base_capacity}–{room.max_capacity} guests
                      </p>
                      {room.description ? (
                        <p className="max-w-2xl text-sm text-muted-foreground">
                          {room.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <form action={toggleRoomTypeActive}>
                      <input type="hidden" name="id" value={room.id} />
                      <input
                        type="hidden"
                        name="next_active"
                        value={String(!room.is_active)}
                      />
                      <Button type="submit" size="sm" variant="outline">
                        {room.is_active ? "Pause" : "Activate"}
                      </Button>
                    </form>
                    <Button
                      type="button"
                      size="sm"
                      variant={isEditing ? "secondary" : "default"}
                      onClick={() =>
                        setEditingId(isEditing ? null : room.id)
                      }
                    >
                      {isEditing ? "Cancel" : "Edit"}
                    </Button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-6 border-t border-border/60 pt-5">
                    <RoomForm room={room} onDone={() => setEditingId(null)} />
                  </div>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
