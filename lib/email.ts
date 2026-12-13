import { currency, formatDate, formatStay } from "@/lib/resort";

type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

type SendEmailResult = {
  sent: boolean;
  reason?: "not-configured" | "request-failed" | "network";
};

const DEFAULT_FROM = "KnT Resort <onboarding@resend.dev>";

/**
 * Sends one email through Resend's REST API.
 * When `RESEND_API_KEY` is missing, the send is skipped without an error so
 * that a reservation still saves.
 */
export async function sendEmail({
  to,
  subject,
  html,
  text,
}: SendEmailInput): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESERVATION_FROM_EMAIL || DEFAULT_FROM;

  if (!apiKey || !to) {
    return { sent: false, reason: "not-configured" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    });

    if (!response.ok) {
      console.error("Reservation email failed:", await response.text());
      return { sent: false, reason: "request-failed" };
    }

    return { sent: true };
  } catch (error) {
    console.error("Reservation email failed:", error);
    return { sent: false, reason: "network" };
  }
}

type ReservationEmailData = {
  guestName: string;
  code: string;
  roomType: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  total: number;
};

function layout(title: string, body: string) {
  return `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;line-height:1.6;color:#111">
  <h2 style="margin:0 0 12px">${title}</h2>
  ${body}
  <p style="margin-top:24px;color:#666;font-size:13px">KnT Resort</p>
</div>`;
}

export function reservationCreatedEmail(data: ReservationEmailData) {
  const subject = `Reservation request received - ${data.code}`;
  const html = layout(
    `We received your request, ${data.guestName}`,
    `<p>Your reservation is pending. The front desk will confirm it shortly.</p>
    <ul style="padding-left:18px">
      <li>Code: <strong>${data.code}</strong></li>
      <li>Room: ${data.roomType}</li>
      <li>Stay: ${formatStay(data.checkIn, data.checkOut)}</li>
      <li>Guests: ${data.guests}</li>
      <li>Estimated total: ${currency.format(data.total)}</li>
    </ul>
    <p>Payment is settled at the resort on arrival.</p>`,
  );
  const text = [
    `We received your reservation request, ${data.guestName}.`,
    `Code: ${data.code}`,
    `Room: ${data.roomType}`,
    `Stay: ${formatStay(data.checkIn, data.checkOut)}`,
    `Guests: ${data.guests}`,
    `Estimated total: ${currency.format(data.total)}`,
    "Your request is pending. The front desk will confirm it shortly.",
  ].join("\n");

  return { subject, html, text };
}

export function reservationStatusEmail(
  status: "confirmed" | "checked_in" | "completed" | "cancelled",
  data: ReservationEmailData,
) {
  const lines: Record<typeof status, { title: string; body: string }> = {
    confirmed: {
      title: "Your reservation is confirmed",
      body: `<p>Your room is now held for your stay. Please arrive after 2:00 PM on your check-in date.</p>`,
    },
    checked_in: {
      title: "You are checked in",
      body: `<p>Welcome to the resort. Your stay ends on ${formatDate(data.checkOut)}.</p>`,
    },
    completed: {
      title: "Thank you for staying with us",
      body: `<p>Your stay is complete. We hope to see you again.</p>`,
    },
    cancelled: {
      title: "Your reservation was cancelled",
      body: `<p>The reservation below is no longer active. Contact the front desk if this was a mistake.</p>`,
    },
  };

  const subject = `${lines[status].title} - ${data.code}`;
  const html = layout(
    lines[status].title,
    `${lines[status].body}
    <ul style="padding-left:18px">
      <li>Code: <strong>${data.code}</strong></li>
      <li>Room: ${data.roomType}</li>
      <li>Stay: ${formatStay(data.checkIn, data.checkOut)}</li>
      <li>Guests: ${data.guests}</li>
      <li>Total: ${currency.format(data.total)}</li>
    </ul>`,
  );
  const text = [
    lines[status].title,
    `Code: ${data.code}`,
    `Room: ${data.roomType}`,
    `Stay: ${formatStay(data.checkIn, data.checkOut)}`,
    `Guests: ${data.guests}`,
    `Total: ${currency.format(data.total)}`,
  ].join("\n");

  return { subject, html, text };
}
