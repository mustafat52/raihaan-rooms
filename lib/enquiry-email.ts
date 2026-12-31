import { SITE } from "./config";
import { buildMessage, type BookingRequest } from "./whatsapp";

export type EnquiryEmailResult =
  | { status: "sent" }
  | { status: "skipped"; reason: "not-configured" }
  | { status: "failed" };

const cleanEnv = (value: string | undefined) => value?.trim() || "";

/**
 * Sends the owner the same enquiry that the guest sends on WhatsApp.
 *
 * Brevo is used because a single sender address can be verified without first
 * setting up a custom sending domain. Configure these server-only variables:
 * - BREVO_API_KEY
 * - ENQUIRY_EMAIL_FROM (the verified sender in Brevo)
 * - ENQUIRY_EMAIL_TO (optional; defaults to SITE.email)
 *
 * Email is a notification copy, not the source of truth: the enquiry is saved
 * in the admin app before this is called, and a failure here must not block
 * the guest from opening WhatsApp.
 */
export async function sendEnquiryEmail(request: BookingRequest): Promise<EnquiryEmailResult> {
  const apiKey = cleanEnv(process.env.BREVO_API_KEY);
  const from = cleanEnv(process.env.ENQUIRY_EMAIL_FROM);
  const to = cleanEnv(process.env.ENQUIRY_EMAIL_TO) || SITE.email;

  if (!apiKey || !from) return { status: "skipped", reason: "not-configured" };

  const subject = request.simple
    ? `New simple-form request — ${request.name} — ${request.checkIn} to ${request.checkOut} — please allot a room and call`
    : request.daytime
      ? `New daytime enquiry — ${request.name} — ${request.checkIn}`
      : `New booking enquiry — ${request.name} — ${request.checkIn} to ${request.checkOut}`;

  // WhatsApp uses *bold* markers; remove them for a clean plain-text email.
  const textContent = buildMessage(request).replaceAll("*", "");

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: `${SITE.name} Website`, email: from },
        to: [{ email: to }],
        subject,
        textContent,
        tags: ["booking-enquiry"],
      }),
      signal: AbortSignal.timeout(8_000),
    });

    if (!response.ok) {
      console.error("Enquiry email failed", { status: response.status });
      return { status: "failed" };
    }

    return { status: "sent" };
  } catch (error) {
    console.error("Enquiry email failed", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return { status: "failed" };
  }
}
