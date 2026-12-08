"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { signUp } from "@/app/actions";
import { A } from "@/lib/assumptions";

export default function SignUpForm({ initialType }: { initialType: "PLAYER" | "VENUE" }) {
  const [state, action, pending] = useActionState(signUp, { error: "", values: { type: initialType, name: "", email: "", area: "", phone: "", venueName: "", address: "" } });
  const v = state.values;
  const [picked, setPicked] = useState<"PLAYER" | "VENUE" | null>(null);
  const type = picked ?? v.type;
  const venue = type === "VENUE";
  return (
    <div className="card p-6">
      <h2 className="text-2xl font-bold">Create your account</h2>
      <form action={action} className="mt-4 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="type" value={type} />
        <div role="group" aria-label="Account type" className="grid grid-cols-2 gap-2 sm:col-span-2">
          {([["PLAYER", "I'm a player"], ["VENUE", "I run a venue"]] as const).map(([t, label]) => (
            <button key={t} type="button" aria-pressed={type === t} data-on={type === t} onClick={() => setPicked(t)} className="chip justify-center">{label}</button>
          ))}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="name" className="mb-1 block text-sm font-semibold">{venue ? "Your name" : "Full name"}</label>
          <input id="name" name="name" autoComplete="name" required defaultValue={v.name} className="input" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="email" className="mb-1 block text-sm font-semibold">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required defaultValue={v.email} className="input" />
        </div>
        <div>
          <label htmlFor="area" className="mb-1 block text-sm font-semibold">{venue ? "Venue area" : "Area"}</label>
          <select key={v.area} id="area" name="area" required defaultValue={v.area} className="input">
            <option value="" disabled>Choose</option>
            {A.areas.map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="phone" className="mb-1 block text-sm font-semibold">{venue ? "Phone" : "Phone (optional)"}</label>
          <input id="phone" name="phone" type="tel" autoComplete="tel" required={venue} defaultValue={v.phone} className="input" />
        </div>
        {venue && (
          <>
            <div className="sm:col-span-2">
              <label htmlFor="venueName" className="mb-1 block text-sm font-semibold">Venue name</label>
              <input id="venueName" name="venueName" required defaultValue={v.venueName} className="input" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="address" className="mb-1 block text-sm font-semibold">Venue address</label>
              <input id="address" name="address" autoComplete="street-address" required defaultValue={v.address} className="input" />
            </div>
          </>
        )}
        <div className="sm:col-span-2">
          <label htmlFor="password" className="mb-1 block text-sm font-semibold">Password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" aria-describedby="pw-hint" />
          <p id="pw-hint" className="mt-1 text-sm text-muted">At least 8 characters.</p>
        </div>
        {venue && <p className="text-sm text-muted sm:col-span-2">Players can see and book your venue once an admin approves it. You can add courts straight away.</p>}
        {state.error && <p role="alert" className="rounded-md bg-clay-tint p-3 text-sm font-semibold text-clay sm:col-span-2">{state.error}</p>}
        <button className="btn btn-primary sm:col-span-2" disabled={pending}>{pending ? "Creating account" : venue ? "Register venue" : "Create account"}</button>
      </form>
      <p className="mt-5 border-t border-line pt-4 text-center">
        Already have an account? <Link href="/login" className="font-bold text-court underline">Sign in</Link>
      </p>
    </div>
  );
}
