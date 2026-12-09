"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/actions";

export default function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, null);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {state.error}
        </div>
      )}
      <div className="space-y-1">
        <label htmlFor="login" className="label">
          Username
        </label>
        <input
          id="login"
          name="login"
          className="input"
          autoComplete="username"
          defaultValue={state?.login ?? ""}
          required
          autoFocus
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="password" className="label">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          className="input"
          autoComplete="current-password"
          required
        />
      </div>
      <button type="submit" className="btn-primary w-full py-2" disabled={pending}>
        {pending ? "Memproses..." : "Masuk"}
      </button>
    </form>
  );
}
