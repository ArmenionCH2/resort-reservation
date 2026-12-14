"use client";

import { useFormStatus } from "react-dom";

import { cancelOwnReservation } from "@/app/actions/reservations";
import { Button } from "@/components/ui/button";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" variant="outline" disabled={pending}>
      {pending ? "Cancelling..." : "Cancel"}
    </Button>
  );
}

export function CancelReservationButton({
  reservationId,
  code,
}: {
  reservationId: string;
  code: string;
}) {
  return (
    <form
      action={cancelOwnReservation}
      onSubmit={(event) => {
        if (
          !window.confirm(
            `Cancel reservation ${code}? This releases your room hold.`,
          )
        ) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="reservation_id" value={reservationId} />
      <SubmitButton />
    </form>
  );
}
