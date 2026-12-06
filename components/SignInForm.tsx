"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signIn } from "@/app/actions";

export default function SignInForm() {
  const [state, action, pending] = useActionState(signIn, { error: "", email: "" });
  return (
    <div className="card p-6">
      <h2 className="text-2xl font-bold">Sign in</h2>
      <form action={action} className="mt-4 space-y-3">
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-semibold">Email</label>
          <input id="email" name="email" type="email" autoComplete="username" required defaultValue={state.email} className="input" />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-semibold">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
        </div>
        {state.error && <p role="alert" className="rounded-md bg-clay-tint p-3 text-sm font-semibold text-clay">{state.error}</p>}
        <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Signing in" : "Sign in"}</button>
      </form>
      <p className="mt-5 border-t border-line pt-4 text-center">
        New to MatchPlay? <Link href="/signup" className="font-bold text-court underline">Create a player account</Link>
      </p>
    </div>
  );
}
