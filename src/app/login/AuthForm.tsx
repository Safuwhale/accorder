"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "./actions";

export function AuthForm({ mode }: { mode: "signin" | "signup" }) {
  const isSignup = mode === "signup";
  const [state, action, pending] = useActionState<AuthState, FormData>(
    isSignup ? signUp : signIn,
    {},
  );

  return (
    <div className="w-full max-w-sm">
      <h1 className="font-display text-3xl font-semibold tracking-tight">
        {isSignup ? "Create your library" : "Welcome back"}
      </h1>
      <p className="mt-2 text-ink-soft">
        {isSignup
          ? "Your books and highlights stay with your account on every device."
          : "Log in to pick up where you left off."}
      </p>

      {state.message ? (
        <p className="mt-8 rounded-xl bg-accent-soft p-4 text-sm" role="status">
          {state.message}
        </p>
      ) : (
        <form action={action} className="mt-8 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              className="rounded-xl border border-line bg-paper-raised px-4 py-3 text-base font-normal outline-none focus:border-accent"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Password
            <input
              name="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              minLength={isSignup ? 8 : undefined}
              required
              className="rounded-xl border border-line bg-paper-raised px-4 py-3 text-base font-normal outline-none focus:border-accent"
            />
          </label>

          {state.error && (
            <p className="text-sm text-danger" role="alert">
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="mt-2 rounded-full bg-accent px-6 py-3 font-medium text-accent-ink hover:opacity-90 disabled:opacity-60"
          >
            {pending ? "One moment…" : isSignup ? "Create account" : "Log in"}
          </button>
        </form>
      )}

      <p className="mt-6 text-sm text-ink-soft">
        {isSignup ? "Already have an account? " : "New to Accorder? "}
        <Link
          href={isSignup ? "/login" : "/login?mode=signup"}
          className="font-medium text-accent underline-offset-4 hover:underline"
        >
          {isSignup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
