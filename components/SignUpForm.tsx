"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signUp } from "@/app/actions";
import { A } from "@/lib/assumptions";

export default function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, { error: "", values: { name: "", email: "", area: "", phone: "" } });
  const v = state.values;
  return (
    <div className="card p-6">
      <h2 className="text-2xl font-bold">Create your player account</h2>
      <form action={action} className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="name" className="mb-1 block text-sm font-semibold">Full name</label>
          <input id="name" name="name" autoComplete="name" required defaultValue={v.name} className="input" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="email" className="mb-1 block text-sm font-semibold">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required defaultValue={v.email} className="input" />
        </div>
        <div>
          <label htmlFor="area" className="mb-1 block text-sm font-semibold">Area</label>
          <select key={v.area} id="area" name="area" required defaultValue={v.area} className="input">
            <option value="" disabled>Choose</option>
            {A.areas.map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="phone" className="mb-1 block text-sm font-semibold">Phone (optional)</label>
          <input id="phone" name="phone" type="tel" autoComplete="tel" defaultValue={v.phone} className="input" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="password" className="mb-1 block text-sm font-semibold">Password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" aria-describedby="pw-hint" />
          <p id="pw-hint" className="mt-1 text-sm text-muted">At least 8 characters.</p>
        </div>
        {state.error && <p role="alert" className="rounded-md bg-clay-tint p-3 text-sm font-semibold text-clay sm:col-span-2">{state.error}</p>}
        <button className="btn btn-primary sm:col-span-2" disabled={pending}>{pending ? "Creating account" : "Create account"}</button>
      </form>
      <p className="mt-5 border-t border-line pt-4 text-center">
        Already have an account? <Link href="/" className="font-bold text-court underline">Sign in</Link>
      </p>
    </div>
  );
}
