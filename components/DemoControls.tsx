"use client";
import { useTransition } from "react";
import { skipTime, resetDemo } from "@/app/actions";
import Icon from "./Icon";

export default function DemoControls({ nowLabel }: { nowLabel: string }) {
  const [pending, start] = useTransition();
  return (
    <details className="relative">
      <summary className="btn btn-ghost btn-sm list-none" aria-label="Demo controls"><Icon name="gear" size={17} /><span className="hidden sm:inline">Demo</span></summary>
      <div className="card absolute right-0 z-50 mt-1 w-64 space-y-2 p-3 shadow-lg">
        <div className="text-sm text-muted">Demo clock: <b className="text-ink">{nowLabel}</b></div>
        <button className="btn btn-ghost btn-sm w-full" disabled={pending} onClick={() => start(() => skipTime(6))}>Skip ahead 6 hours</button>
        <button className="btn btn-ghost btn-sm w-full" disabled={pending} onClick={() => start(() => skipTime(24))}>Skip ahead 1 day</button>
        <button className="btn btn-danger btn-sm w-full" disabled={pending} onClick={() => { if (confirm("Reset all demo data?")) start(() => resetDemo()); }}>Reset demo data</button>
      </div>
    </details>
  );
}
