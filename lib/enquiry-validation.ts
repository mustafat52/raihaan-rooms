/**
 * Every field on the public enquiry form is required, except notes
 * ("Anything we should know"), which Mustafa clarified stays optional.
 * The same checks run in the browser (components/BookForm.tsx) and again on
 * the server (app/api/requests/route.ts), so an incomplete enquiry can
 * neither open WhatsApp nor be saved in admin.
 *
 * The one thing a daytime/transit guest does not choose is the room: the
 * owner allots it from the system's suggestions. That is not a guest field.
 */

export type EnquiryField =
  | "name"
  | "phone"
  | "its"
  | "city"
  | "dates"
  | "times"
  | "guests"
  | "rooms"
  | "notes";

export type EnquiryErrors = Partial<Record<EnquiryField, string>>;

export type EnquiryInput = {
  name: string;
  phone: string;
  its: string;
  city: string;
  daytime: boolean;
  checkIn: string;
  checkOut: string;
  arrival: string;
  departure: string;
  adults: unknown;
  children: unknown;
  /** Rooms chosen by the guest. Required for overnight; always empty for daytime. */
  roomCount: number;
  /** Set when a chosen overnight room is unavailable for the exact times. */
  roomUnavailable?: boolean;
  notes: string;
};

const isTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const isCount = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

export function validateEnquiry(input: EnquiryInput): EnquiryErrors {
  const errors: EnquiryErrors = {};

  if (input.name.trim().length < 2) errors.name = "Enter your full name.";

  const phoneDigits = input.phone.replace(/\D/g, "").length;
  if (phoneDigits < 10 || phoneDigits > 15) {
    errors.phone = "Enter your WhatsApp number (10 to 15 digits).";
  }

  if (!/^\d{8}$/.test(input.its.replace(/\s/g, ""))) {
    errors.its = "Enter your 8-digit ITS number.";
  }

  if (!input.city.trim()) errors.city = "Enter the city you are coming from.";

  if (input.daytime) {
    if (!input.checkIn) errors.dates = "Choose the date.";
    if (!isTime(input.arrival) || !isTime(input.departure)) {
      errors.times = "Choose your arrival and leaving times.";
    } else if (minutes(input.departure) <= minutes(input.arrival)) {
      errors.times = "The leaving time must be after the arrival time.";
    } else if (minutes(input.departure) - minutes(input.arrival) > 12 * 60) {
      errors.times = "A daytime visit is up to 12 hours. For longer, choose an overnight stay.";
    }
  } else {
    if (!input.checkIn || !input.checkOut || input.checkOut <= input.checkIn) {
      errors.dates = "Choose a check-in date and a later check-out date.";
    }
    if (!isTime(input.arrival) || !isTime(input.departure)) {
      errors.times =
        "Choose your arrival time and check-out time. They can be at any time — there is no fixed check-in or checkout time.";
    }
    if (input.roomCount === 0) errors.rooms = "Choose at least one room.";
    else if (input.roomUnavailable) {
      errors.rooms =
        "A room you chose is not available for these dates and times, including the 2-hour housekeeping gap between guests. Remove it or change your dates/times.";
    }
  }

  // Adults and children are explicit choices; 0 children is a valid answer,
  // but the fields must be present and sane.
  if (!isCount(input.adults, 1, 50) || !isCount(input.children, 0, 50)) {
    errors.guests = "Choose how many adults and children are coming.";
  }

  // Notes are the one optional field: blank submits fine, and when the
  // guest does write something it flows to WhatsApp, email and admin.

  return errors;
}

export const enquiryIsValid = (input: EnquiryInput) =>
  Object.keys(validateEnquiry(input)).length === 0;
