"use client";

import { useActionState } from "react";
import { login } from "@/app/admin/actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="mt-8 rounded-3xl bg-white p-6 text-ink">
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Password</span>
        <input
          name="password"
          type="password"
          required
          autoFocus
          autoComplete="current-password"
          className="w-full rounded-xl border border-line bg-white px-4 py-3 text-base"
          aria-invalid={!!state?.error}
        />
      </label>
      {state?.error && (
        <p role="alert" className="mt-3 text-sm text-rust">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="mt-5 min-h-12 w-full rounded-full bg-ink font-semibold text-white hover:bg-navy-2 disabled:opacity-60"
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
