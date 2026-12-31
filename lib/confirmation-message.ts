import { ADMIN } from "./admin-config";
import { cancellationText } from "./cancellation";
import { SITE } from "./config";
import { bookingTotal } from "./payments";
import { datePart, fmtDate, fmtDT, fmtTime, money, timePart } from "./time";
import type { Booking, ConfirmationMessageSettings } from "./types";

export type ConfirmationMessageSettingsInput = {
  staffNumber1: string;
  staffNumber2: string;
  googleLocationUrl: string;
  instagramUrl: string;
};

export type ConfirmationMessageSettingsValidation =
  | { ok: true; value: ConfirmationMessageSettingsInput }
  | { ok: false; error: string };

export const defaultGoogleLocationUrl = () =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(SITE.addressLines.join(" "))}`;

export const defaultConfirmationMessageSettings = (): ConfirmationMessageSettings => ({
  id: "confirmationMessage",
  staffNumber1: "",
  staffNumber2: "",
  googleLocationUrl: defaultGoogleLocationUrl(),
  instagramUrl: "",
  updatedAt: "",
});

/** Fill defaults only for a missing record/field; a saved blank stays blank. */
export function withConfirmationMessageDefaults(
  stored?: Partial<ConfirmationMessageSettings> | null,
): ConfirmationMessageSettings {
  const defaults = defaultConfirmationMessageSettings();
  if (!stored) return defaults;
  return {
    id: "confirmationMessage",
    staffNumber1: stored.staffNumber1 ?? defaults.staffNumber1,
    staffNumber2: stored.staffNumber2 ?? defaults.staffNumber2,
    googleLocationUrl: stored.googleLocationUrl ?? defaults.googleLocationUrl,
    instagramUrl: stored.instagramUrl ?? defaults.instagramUrl,
    updatedAt: stored.updatedAt ?? "",
  };
}

const clean = (value: unknown) => String(value ?? "").trim();

function validatePhone(label: string, value: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const phone = clean(value);
  if (!phone) return { ok: true, value: "" };
  if (phone.length > 25 || !/^\+?[\d\s()-]+$/.test(phone)) {
    return { ok: false, error: `${label} should contain only a phone number.` };
  }
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) {
    return { ok: false, error: `${label} should have 10 to 15 digits, or be left blank.` };
  }
  return { ok: true, value: phone };
}

function validateUrl(
  label: string,
  value: unknown,
  kind: "google" | "instagram",
): { ok: true; value: string } | { ok: false; error: string } {
  let raw = clean(value);
  if (!raw) return { ok: true, value: "" };
  if (raw.length > 500) return { ok: false, error: `${label} is too long.` };

  if (kind === "instagram" && /^@?[A-Za-z0-9._]{1,30}$/.test(raw)) {
    raw = `https://www.instagram.com/${raw.replace(/^@/, "")}/`;
  } else if (!/^https?:\/\//i.test(raw)) {
    // Accept a pasted domain/path such as instagram.com/name or maps.app.goo.gl/...
    if (!/^[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:\/\S*)?$/.test(raw)) {
      return {
        ok: false,
        error:
          kind === "instagram"
            ? "Instagram should be a full link or a handle such as @raihanrooms, or be left blank."
            : "Google Location should be a full Google Maps link, or be left blank.",
      };
    }
    raw = `https://${raw}`;
  }

  try {
    const url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".")) {
      return { ok: false, error: `${label} should be a valid http or https link, or be left blank.` };
    }
    return { ok: true, value: url.href };
  } catch {
    return { ok: false, error: `${label} should be a valid link, or be left blank.` };
  }
}

/** Shared client/server validation for the confirmation-message settings. */
export function validateConfirmationMessageSettings(
  input: ConfirmationMessageSettingsInput,
): ConfirmationMessageSettingsValidation {
  const staffNumber1 = validatePhone("Attending staff number 1", input.staffNumber1);
  if (!staffNumber1.ok) return staffNumber1;
  const staffNumber2 = validatePhone("Attending staff number 2", input.staffNumber2);
  if (!staffNumber2.ok) return staffNumber2;
  const googleLocationUrl = validateUrl("Google Location", input.googleLocationUrl, "google");
  if (!googleLocationUrl.ok) return googleLocationUrl;
  const instagramUrl = validateUrl("Instagram", input.instagramUrl, "instagram");
  if (!instagramUrl.ok) return instagramUrl;

  return {
    ok: true,
    value: {
      staffNumber1: staffNumber1.value,
      staffNumber2: staffNumber2.value,
      googleLocationUrl: googleLocationUrl.value,
      instagramUrl: instagramUrl.value,
    },
  };
}

/**
 * The exact confirmed-booking WhatsApp text. Blank staff numbers/links are
 * omitted rather than sent as placeholders. An unpriced booking never gets an
 * invented total or balance.
 */
export function confirmationText(
  booking: Booking,
  roomNames: string[],
  received: number = booking.advance,
  settings: ConfirmationMessageSettings = defaultConfirmationMessageSettings(),
): string {
  const total = bookingTotal(booking);
  const receivedAmount = Math.max(0, received || 0);
  const lines = [
    roomNames.length === 1 ? "Room is confirmed." : "Rooms are confirmed.",
    "",
    `${roomNames.length === 1 ? "Room" : "Rooms"}: ${roomNames.join(", ")}`,
    `Check-in: ${fmtDT(booking.start)}`,
    `Check-out: ${fmtDT(booking.end)}`,
    total == null
      ? `Total: To be confirmed  Received: ${money(receivedAmount)}`
      : `Total: ${money(total)}  Received: ${money(receivedAmount)}`,
  ];

  if (total != null) {
    lines.push("", `Balance to pay: ${money(Math.max(0, total - receivedAmount))}`);
  }

  lines.push(
    "",
    "Please carry an ID (ITS card) proof for every guest.",
    "Call and reconfirm your booking 24 hours before your arrival.",
  );

  const staffNumbers = [settings.staffNumber1, settings.staffNumber2].map(clean).filter(Boolean);
  if (staffNumbers.length > 0) {
    lines.push("", "Attending staff numbers:", ...staffNumbers.map((number, i) => `${i + 1} - ${number}`));
  }

  const links: string[] = [];
  if (clean(settings.googleLocationUrl)) links.push(`Google Location: ${clean(settings.googleLocationUrl)}`);
  if (clean(settings.instagramUrl)) links.push(`Instagram: ${clean(settings.instagramUrl)}`);
  if (links.length > 0) lines.push("", ...links);

  return lines.join("\n");
}

/** WhatsApp reply text for every booking status. Confirmed always uses the format above. */
export function replyText(
  booking: Booking,
  roomNames: string[],
  received: number = booking.advance,
  settings: ConfirmationMessageSettings = defaultConfirmationMessageSettings(),
): string {
  if (booking.status === "confirmed") return confirmationText(booking, roomNames, received, settings);
  if (booking.status === "cancelled") return cancellationText(booking, roomNames, received);

  if (datePart(booking.start) === datePart(booking.end)) {
    if (booking.source === "simple") {
      return `${ADMIN.greeting} ${booking.name}, this is Raihan Rooms about your room request for ${fmtDate(datePart(booking.start))}. We will confirm your room and the exact time with you.`;
    }
    return `${ADMIN.greeting} ${booking.name}, this is Raihan Rooms about your daytime request on ${fmtDT(booking.start)} to ${fmtTime(timePart(booking.end))}.`;
  }
  const stay = `${fmtDate(datePart(booking.start))} to ${fmtDate(datePart(booking.end))}`;
  if (roomNames.length === 0) {
    return `${ADMIN.greeting} ${booking.name}, this is Raihan Rooms about your room request (${stay}). We will confirm your room with you.`;
  }
  return `${ADMIN.greeting} ${booking.name}, this is Raihan Rooms about your request for ${roomNames.join(", ")} (${stay}).`;
}

/** Mustafa's example, used for the live settings preview. */
export const CONFIRMATION_PREVIEW_BOOKING: Booking = {
  id: "preview",
  status: "confirmed",
  source: "manual",
  name: "Guest",
  phone: "",
  its: "",
  city: "",
  rooms: [{ roomId: "preview-room", amount: 35000 }],
  start: "2026-12-28T07:10",
  end: "2027-01-07T14:35",
  adults: 1,
  children: 0,
  advance: 1500,
  notes: "",
  createdAt: "",
  updatedAt: "",
};
