"use client";

import { useActionState } from "react";

import {
  updateOwnProfile,
  type ProfileFormState,
} from "@/app/actions/reservations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: ProfileFormState = { status: "idle", message: "" };

export function ProfileForm({
  defaultFullName,
  defaultPhone,
  email,
}: {
  defaultFullName: string;
  defaultPhone: string;
  email: string;
}) {
  const [state, formAction, isPending] = useActionState(
    updateOwnProfile,
    initialState,
  );

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-3">
      <div className="grid gap-1.5">
        <Label htmlFor="profile-full-name">Full name</Label>
        <Input
          id="profile-full-name"
          name="full_name"
          defaultValue={defaultFullName}
          required
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="profile-phone">Phone number</Label>
        <Input
          id="profile-phone"
          name="phone"
          type="tel"
          defaultValue={defaultPhone}
          placeholder="+63 912 345 6789"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="profile-email">Email (account)</Label>
        <Input id="profile-email" value={email} disabled />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <Button type="submit" size="sm" variant="outline" disabled={isPending}>
          {isPending ? "Saving..." : "Save contact details"}
        </Button>
        {state.status !== "idle" ? (
          <span
            className={`text-xs ${
              state.status === "error"
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-700 dark:text-emerald-300"
            }`}
          >
            {state.message}
          </span>
        ) : null}
      </div>
    </form>
  );
}
