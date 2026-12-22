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
    <main className="grid min-h-dvh place-items-center px-3 py-6">
      <form onSubmit={submit} className="rise w-full max-w-lg rounded-panel bg-panel p-7 sm:p-10">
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
            className="h-12 min-w-0 flex-1 rounded-full bg-object px-5 text-base text-ink outline-none placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
          />
          <Button disabled={busy || !code} className="h-12 px-6 text-base">Open the demo</Button>
        </div>
        {error && <p className="mt-3 text-sm text-bad">{error}</p>}
      </form>
    </main>
  );
}
