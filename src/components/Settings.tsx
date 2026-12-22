"use client";
import { useEffect, useState } from "react";
import type { DemoState } from "@/server/state";
import { Button } from "./ui";

type Policy = DemoState["policies"][string];
type Editable = Omit<Policy, "id" | "clientId" | "clientName" | "version">;
type Version = { version: number; changedBy: string; changeNote: string | null; createdAt: string; active: boolean };

const SPECIES = ["dog", "cat", "rabbit", "bird", "reptile", "rodent"] as const;
const pick = (p: Policy): Editable => ({
  petsAllowed: p.petsAllowed, allowedSpecies: p.allowedSpecies, feeBasis: p.feeBasis, feePerPet: p.feePerPet, capPerPet: p.capPerPet,
  maxPets: p.maxPets, maxDogWeightLb: p.maxDogWeightLb, exceptionsTo: p.exceptionsTo, discounts: p.discounts,
});

export function Settings(props: {
  clients: DemoState["clients"];
  clientId: string;
  onClient: (id: string) => void;
  policy: Policy;
  onSave: (p: Editable, note: string) => Promise<void>;
}) {
  const { policy } = props;
  const [draft, setDraft] = useState<Editable>(pick(policy));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [versions, setVersions] = useState<Version[]>([]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(pick(policy));

  useEffect(() => {
    void fetch(`/api/settings?clientId=${props.clientId}`).then(async (r) => {
      if (r.ok) setVersions((await r.json()).versions);
    });
  }, [props.clientId, policy.version]);

  const set = <K extends keyof Editable>(k: K, v: Editable[K]) => setDraft((d) => ({ ...d, [k]: v }));

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await props.onSave(draft, note);
      setNote("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  }

  return (
    <div>
      <h2 className="text-xl font-semibold">Clients</h2>
      <div className="mt-3 flex flex-col gap-1.5" role="radiogroup" aria-label="Client">
        {props.clients.map((c) => {
          const on = c.id === props.clientId;
          return (
            <button
              key={c.id}
              role="radio"
              aria-checked={on}
              onClick={() => props.onClient(c.id)}
              className={`rounded-2xl px-4 py-3 text-left transition-colors ${on ? "bg-ink text-white" : "bg-white text-ink hover:bg-tone-2"}`}
            >
              <span className="block font-semibold">{c.name}</span>
              <span className={`mt-0.5 block text-sm ${on ? "text-white/75" : "text-muted"}`}>
                {c.units} units · {c.description.split(".")[0]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-8 flex items-baseline justify-between">
        <h2 className="text-xl font-semibold">Pet rules</h2>
        <span className="text-sm text-muted tnum">Version {policy.version}</span>
      </div>
      <p className="mt-1 text-sm text-muted">What the database holds for {policy.clientName}. Code reads this on every message.</p>

      <div className="mt-4 flex flex-col gap-4 text-sm">
        <Toggle label="Pets allowed" value={draft.petsAllowed} onChange={(v) => set("petsAllowed", v)} />

        <fieldset disabled={!draft.petsAllowed} className="flex flex-col gap-4 disabled:opacity-45">
          <div>
            <span className="font-medium text-ink">Animals allowed</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SPECIES.map((s) => {
                const on = draft.allowedSpecies.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set("allowedSpecies", on ? draft.allowedSpecies.filter((x) => x !== s) : [...draft.allowedSpecies, s])}
                    className={`rounded-full px-3 py-1.5 capitalize transition-colors ${on ? "bg-accent text-white" : "bg-white text-body hover:bg-tone-2"}`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>

          <Segmented
            label="Fee is charged"
            value={draft.feeBasis}
            options={[["per_stay", "Per stay"], ["per_night", "Per night"]]}
            onChange={(v) => set("feeBasis", v)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Num label="Fee per pet" prefix="$" value={draft.feePerPet} onChange={(v) => set("feePerPet", v ?? 0)} />
            {draft.feeBasis === "per_night" ? (
              <Num label="Max per pet per stay" prefix="$" value={draft.capPerPet} placeholder="No cap" onChange={(v) => set("capPerPet", v)} />
            ) : (
              <div />
            )}
            <Num label="Max pets" value={draft.maxPets} onChange={(v) => set("maxPets", v ?? 0)} />
            <Num label="Max dog weight" suffix="lb" value={draft.maxDogWeightLb} placeholder="No limit" onChange={(v) => set("maxDogWeightLb", v)} />
          </div>
          <Segmented
            label="When a request breaks a rule"
            value={draft.exceptionsTo}
            options={[["owner", "Ask the owner"], ["auto_decline", "Decline"]]}
            onChange={(v) => set("exceptionsTo", v)}
          />
          <Segmented
            label="Discount requests"
            value={draft.discounts}
            options={[["ask_owner", "Ask the owner"], ["never", "Never"]]}
            onChange={(v) => set("discounts", v)}
          />
        </fieldset>
      </div>

      <div className={`mt-5 rounded-2xl p-4 transition-colors ${dirty ? "bg-accent-soft" : "bg-tone-2"}`}>
        <label htmlFor="note" className="text-sm font-medium text-ink">What changed (optional)</label>
        <input
          id="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          placeholder="e.g. Owner now accepts 3 dogs"
          className="mt-1.5 w-full rounded-full bg-white px-4 py-2 text-sm text-ink outline-none ring-1 ring-tone-3 focus:ring-2 focus:ring-accent"
        />
        <div className="mt-3 flex items-center gap-2">
          <Button onClick={save} disabled={!dirty || busy}>
            {busy ? "Saving…" : `Save as version ${policy.version + 1}`}
          </Button>
          {dirty && (
            <Button variant="ghost" onClick={() => setDraft(pick(policy))}>
              Undo
            </Button>
          )}
        </div>
        {error && <p className="mt-2 text-sm text-bad">{error}</p>}
      </div>

      {versions.length > 0 && (
        <div className="mt-6">
          <h3 className="text-base font-semibold">History</h3>
          <ol className="mt-2 flex flex-col gap-1 text-sm">
            {versions.map((v) => (
              <li key={v.version} className="flex gap-3 rounded-xl px-3 py-2 odd:bg-white/70">
                <span className="w-7 shrink-0 font-semibold text-ink tnum">v{v.version}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body">{v.changeNote ?? (v.version === 1 ? "Original settings" : "Settings changed")}</span>
                  <span className="text-xs text-muted">
                    {v.changedBy} · {new Date(v.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={value} onClick={() => onChange(!value)} className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-left">
      <span className="font-medium text-ink">{label}</span>
      <span className={`relative h-6 w-11 rounded-full transition-colors ${value ? "bg-accent" : "bg-tone-3"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${value ? "translate-x-[22px]" : "translate-x-0.5"}`} />
      </span>
    </button>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div>
      <span className="font-medium text-ink">{label}</span>
      <div className="mt-2 grid grid-flow-col gap-1 rounded-full bg-white p-1" role="radiogroup" aria-label={label}>
        {options.map(([v, l]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={`rounded-full px-3 py-1.5 transition-colors ${value === v ? "bg-ink text-white" : "text-body hover:bg-tone-2"}`}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

function Num(props: { label: string; value: number | null; onChange: (v: number | null) => void; prefix?: string; suffix?: string; placeholder?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-medium text-ink">{props.label}</span>
      <span className="flex items-center rounded-full bg-white px-4 py-2 ring-1 ring-tone-3 focus-within:ring-2 focus-within:ring-accent">
        {props.prefix && <span className="mr-1 text-muted">{props.prefix}</span>}
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={props.value ?? ""}
          placeholder={props.placeholder}
          onChange={(e) => props.onChange(e.target.value === "" ? null : Math.max(0, Math.round(Number(e.target.value))))}
          className="w-full min-w-0 bg-transparent text-ink outline-none tnum placeholder:text-muted"
        />
        {props.suffix && <span className="ml-1 text-muted">{props.suffix}</span>}
      </span>
    </label>
  );
}
