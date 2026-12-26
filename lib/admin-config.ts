export const ADMIN = {
  // There is no standard check-in or checkout time: every booking carries
  // its own exact start/end, and consecutive confirmed bookings on a room
  // simply need a 2-hour housekeeping gap between them.
  /** First word of the WhatsApp message the owner sends to a guest. */
  greeting: "Salaam",
  sessionDays: 30,
};
