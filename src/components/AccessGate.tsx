"use client";
import { useState } from "react";
import { Button } from "./ui";

export function AccessGate() {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await fetch("/api/access", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
    if (r.ok) location.reload();
    else setError((await r.json()).error ?? "That didn't work.");
    setBusy(false);
  }

  return (
    <main className="grid min-h-screen place-items-center bg-tone-1 px-6">
      <form onSubmit={submit} className="w-full max-w-md">
        <h1 className="text-4xl font-semibold leading-[1.05] sm:text-5xl">
          Pet fees, decided by <span className="text-accent">your rules.</span>
        </h1>
        <p className="mt-4 text-base leading-relaxed text-body">
          A working prototype by Leo Lopes for Extenteam. Enter the access code from the email to try it.
        </p>
        <div className="mt-8 flex gap-2">
          <label className="sr-only" htmlFor="code">Access code</label>
          <input
            id="code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoFocus
            autoComplete="off"
            placeholder="Access code"
            className="min-w-0 flex-1 rounded-full bg-white px-5 py-3 text-base text-ink outline-none ring-1 ring-tone-3 focus:ring-2 focus:ring-accent"
          />
          <Button disabled={busy || !code} className="px-6 py-3 text-base">Open</Button>
        </div>
        {error && <p className="mt-3 text-sm text-bad">{error}</p>}
      </form>
    </main>
  );
}
