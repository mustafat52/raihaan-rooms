"use client";

import { useActionState } from "react";
import { login } from "@/app/login/actions";

/** The one sign-in form. No role selector — the password decides. */
export default function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="mt-5 rounded-lg border border-[#d9d1bf] bg-[#fffdf7] p-5 text-[#22251f]">
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Password</span>
        <input
          name="password"
          type="password"
          required
          autoFocus
          autoComplete="current-password"
          className="min-h-12 w-full rounded-lg border border-[#c9bfa6] bg-white px-3 py-2.5 text-base focus:border-[#3d5c40] focus:outline-none focus:ring-2 focus:ring-[#3d5c40]/25"
          aria-invalid={!!state?.error}
        />
      </label>
      {state?.error && (
        <p role="alert" className="mt-3 text-sm text-[#8f3d31]">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="mt-4 min-h-12 w-full rounded-lg border border-[#22251f] bg-[#22251f] font-semibold text-white hover:bg-[#34382f] disabled:opacity-60"
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
