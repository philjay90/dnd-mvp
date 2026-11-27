"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type FormState } from "./actions";

export function LoginForm({ mode }: { mode: "signin" | "signup" }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "signup" ? signUp : signIn, {});
  return (
    <form action={action}>
      {mode === "signup" && (
        <>
          <label htmlFor="display_name">Player name (your friends see this)</label>
          <input id="display_name" name="display_name" type="text" required minLength={2} maxLength={24} autoComplete="nickname" />
        </>
      )}
      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" required autoComplete="email" />
      <label htmlFor="password">Password</label>
      <input
        id="password"
        name="password"
        type="password"
        required
        minLength={mode === "signup" ? 8 : 1}
        autoComplete={mode === "signup" ? "new-password" : "current-password"}
      />
      {state.error && <p className="error" role="alert">{state.error}</p>}
      {state.message && <p className="ok" role="status">{state.message}</p>}
      <div className="row">
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "..." : mode === "signup" ? "Create account" : "Sign in"}
        </button>
        {mode === "signup" ? (
          <Link className="link" href="/login">I have an account</Link>
        ) : (
          <Link className="link" href="/login?mode=signup">New here?</Link>
        )}
      </div>
    </form>
  );
}
