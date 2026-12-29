"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, TriangleAlert } from "lucide-react";
import { saveConfirmationMessageSettings } from "@/app/admin/actions";
import {
  CONFIRMATION_PREVIEW_BOOKING,
  confirmationText,
  validateConfirmationMessageSettings,
  type ConfirmationMessageSettingsInput,
} from "@/lib/confirmation-message";
import type { ConfirmationMessageSettings } from "@/lib/types";
import { btnDark, card, field } from "./Bits";

const lbl = "mb-1.5 block text-sm font-medium";
const hint = "mt-1 text-xs leading-relaxed text-[#5f6459]";

export default function MessageSettingsManager({ initial }: { initial: ConfirmationMessageSettings }) {
  const [form, setForm] = useState<ConfirmationMessageSettingsInput>({
    staffNumber1: initial.staffNumber1,
    staffNumber2: initial.staffNumber2,
    googleLocationUrl: initial.googleLocationUrl,
    instagramUrl: initial.instagramUrl,
  });
  const [saved, setSaved] = useState(initial);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, start] = useTransition();

  const set = (key: keyof ConfirmationMessageSettingsInput, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setNotice("");
  };

  const previewSettings: ConfirmationMessageSettings = useMemo(
    () => ({ id: "confirmationMessage", ...form, updatedAt: saved.updatedAt }),
    [form, saved.updatedAt],
  );
  const preview = confirmationText(CONFIRMATION_PREVIEW_BOOKING, ["Room 304"], 1500, previewSettings);
  const missing = [
    !form.staffNumber1.trim() && "attending staff number 1",
    !form.staffNumber2.trim() && "attending staff number 2",
    !form.instagramUrl.trim() && "Instagram link",
  ].filter(Boolean) as string[];
  const dirty =
    form.staffNumber1 !== saved.staffNumber1 ||
    form.staffNumber2 !== saved.staffNumber2 ||
    form.googleLocationUrl !== saved.googleLocationUrl ||
    form.instagramUrl !== saved.instagramUrl;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const checked = validateConfirmationMessageSettings(form);
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    start(async () => {
      const result = await saveConfirmationMessageSettings(checked.value);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(result.settings);
      setForm({
        staffNumber1: result.settings.staffNumber1,
        staffNumber2: result.settings.staffNumber2,
        googleLocationUrl: result.settings.googleLocationUrl,
        instagramUrl: result.settings.instagramUrl,
      });
      setNotice("Message settings saved. New confirmation messages will use these details.");
    });
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]">
      <form onSubmit={submit} className={`${card} space-y-5`}>
        <div>
          <h2 className="text-lg">Confirmation message details</h2>
          <p className="mt-1 text-sm leading-relaxed text-[#5f6459]">
            These details appear at the end of the WhatsApp message sent after a room is confirmed and locked.
            Blank details are left out of the message.
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-[#d8a99d] bg-[#f7e9e4] px-4 py-3 text-sm text-[#8f3d31]">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="flex items-start gap-2 rounded-lg border border-[#b9c4b2] bg-[#eef0e6] px-4 py-3 text-sm text-[#3d5c40]">
            <Check size={18} className="mt-0.5 shrink-0" aria-hidden /> {notice}
          </p>
        )}
        {missing.length > 0 && (
          <p className="flex items-start gap-2 rounded-lg border border-[#e2cf9d] bg-[#fbf3df] px-4 py-3 text-sm text-[#7c5a12]">
            <TriangleAlert size={18} className="mt-0.5 shrink-0" aria-hidden />
            <span>
              Still to fill: <b>{missing.join(", ")}</b>. Until then, {missing.length === 1 ? "it is" : "they are"} omitted
              from confirmation messages.
            </span>
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={lbl} htmlFor="staff-number-1">Attending staff number 1</label>
            <input
              id="staff-number-1"
              className={field}
              inputMode="tel"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              value={form.staffNumber1}
              onChange={(e) => set("staffNumber1", e.target.value)}
            />
            <p className={hint}>Shown exactly as typed. Leave blank to omit.</p>
          </div>
          <div>
            <label className={lbl} htmlFor="staff-number-2">Attending staff number 2</label>
            <input
              id="staff-number-2"
              className={field}
              inputMode="tel"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              value={form.staffNumber2}
              onChange={(e) => set("staffNumber2", e.target.value)}
            />
            <p className={hint}>Shown exactly as typed. Leave blank to omit.</p>
          </div>
        </div>

        <div>
          <label className={lbl} htmlFor="google-location">Google Location link</label>
          <input
            id="google-location"
            className={field}
            inputMode="url"
            autoComplete="url"
            placeholder="https://maps.app.goo.gl/..."
            value={form.googleLocationUrl}
            onChange={(e) => set("googleLocationUrl", e.target.value)}
          />
          <p className={hint}>Starts with a Google Maps search for the property address. Replace it with the exact pin link when available.</p>
        </div>

        <div>
          <label className={lbl} htmlFor="instagram-link">Instagram link</label>
          <input
            id="instagram-link"
            className={field}
            inputMode="url"
            autoComplete="url"
            placeholder="@raihanrooms or https://www.instagram.com/..."
            value={form.instagramUrl}
            onChange={(e) => set("instagramUrl", e.target.value)}
          />
          <p className={hint}>A handle such as @raihanrooms is converted to a full Instagram link when saved.</p>
        </div>

        <button type="submit" disabled={busy || !dirty} className={`${btnDark} w-full sm:w-auto`}>
          {busy ? "Saving..." : "Save message settings"}
        </button>
      </form>

      <section className={`${card} lg:sticky lg:top-6`} aria-labelledby="confirmation-preview">
        <h2 id="confirmation-preview" className="text-lg">Live preview</h2>
        <p className="mt-1 text-sm text-[#5f6459]">Sample booking: Room 304, ₹35,000 total, ₹1,500 received.</p>
        <pre className="mt-4 whitespace-pre-wrap break-words rounded-lg border border-[#d9d1bf] bg-[#f3f7ec] p-4 font-sans text-[15px] leading-relaxed text-[#22251f]">
          {preview}
        </pre>
        <p className="mt-3 text-xs leading-relaxed text-[#5f6459]">
          This opens in WhatsApp ready to send. It is not sent automatically.
        </p>
      </section>
    </div>
  );
}
