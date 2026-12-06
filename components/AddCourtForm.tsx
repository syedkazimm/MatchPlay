"use client";
import { useActionState } from "react";
import { addCourt } from "@/app/actions";

export default function AddCourtForm({ sports }: { sports: { id: number; name: string }[] }) {
  const [state, action, pending] = useActionState(addCourt, { error: "" });
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3">
      <div>
        <label htmlFor="court-name" className="mb-1 block text-sm font-semibold">Court name</label>
        <input id="court-name" name="name" required maxLength={40} placeholder="Court 1" className="input" />
      </div>
      <div>
        <label htmlFor="court-sport" className="mb-1 block text-sm font-semibold">Sport</label>
        <select id="court-sport" name="sportId" required defaultValue="" className="input">
          <option value="" disabled>Choose</option>
          {sports.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="court-price" className="mb-1 block text-sm font-semibold">Price per hour (Rs)</label>
        <input id="court-price" name="price" type="number" inputMode="numeric" min={500} max={100000} step={50} required className="input" />
      </div>
      {state.error && <p role="alert" className="rounded-md bg-clay-tint p-3 text-sm font-semibold text-clay sm:col-span-3">{state.error}</p>}
      <button className="btn btn-primary sm:col-span-3" disabled={pending}>{pending ? "Adding" : "Add court"}</button>
    </form>
  );
}
