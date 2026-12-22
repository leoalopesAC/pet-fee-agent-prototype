"use client";
import { useEffect, useState } from "react";
import type { DemoState } from "@/server/state";
import { Button, Field } from "./ui";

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
    <div className="flex flex-col gap-7">
      <section>
        <h2 className="text-xl font-semibold">Clients.</h2>
        <div className="mt-3 flex flex-col gap-1.5" role="radiogroup" aria-label="Client">
          {props.clients.map((c) => {
            const on = c.id === props.clientId;
            return (
              <button
                key={c.id}
                role="radio"
                aria-checked={on}
                onClick={() => props.onClient(c.id)}
                className={`rounded-object px-4 py-3 text-left transition-[background-color,transform] active:scale-[0.99] ${on ? "bg-ink text-white" : "bg-object text-ink hover:bg-object-2"}`}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{c.name}</span>
                  <span className={`text-sm tnum ${on ? "text-white/70" : "text-muted"}`}>{c.units} units</span>
                </span>
                <span className={`mt-0.5 block text-sm ${on ? "text-white/75" : "text-muted"}`}>{c.description.split(".")[0]}.</span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-semibold">Pet rules.</h2>
          <span className="rounded-full bg-object px-2.5 py-0.5 text-sm font-medium text-ink tnum">v{policy.version}</span>
        </div>
        <p className="mt-1 text-sm text-muted">Stored in the database for {policy.clientName}. Code reads them on every message.</p>

        <div className="mt-4 flex flex-col gap-4 text-sm">
          <Toggle label="Pets allowed" value={draft.petsAllowed} onChange={(v) => set("petsAllowed", v)} />

          <fieldset disabled={!draft.petsAllowed} className="flex flex-col gap-4 transition-opacity disabled:opacity-40">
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
                      className={`rounded-full px-3.5 py-1.5 capitalize transition-[background-color,transform] active:scale-95 ${on ? "bg-accent text-white" : "bg-object text-body hover:bg-object-2"}`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>

            <Segmented label="Fee is charged" value={draft.feeBasis} options={[["per_stay", "Per stay"], ["per_night", "Per night"]]} onChange={(v) => set("feeBasis", v)} />
            <div className="grid grid-cols-2 gap-x-3 gap-y-4">
              <Num label="Fee per pet" prefix="$" value={draft.feePerPet} onChange={(v) => set("feePerPet", v ?? 0)} />
              {draft.feeBasis === "per_night" ? <Num label="Max per pet, per stay" prefix="$" value={draft.capPerPet} placeholder="No cap" onChange={(v) => set("capPerPet", v)} /> : <div />}
              <Num label="Max pets" value={draft.maxPets} onChange={(v) => set("maxPets", v ?? 0)} />
              <Num label="Max dog weight" suffix="lb" value={draft.maxDogWeightLb} placeholder="No limit" onChange={(v) => set("maxDogWeightLb", v)} />
            </div>
            <Segmented label="When a request breaks a rule" value={draft.exceptionsTo} options={[["owner", "Ask the owner"], ["auto_decline", "Decline"]]} onChange={(v) => set("exceptionsTo", v)} />
            <Segmented label="Discount requests" value={draft.discounts} options={[["ask_owner", "Ask the owner"], ["never", "Never"]]} onChange={(v) => set("discounts", v)} />
          </fieldset>
        </div>

        <div className={`mt-5 rounded-object p-4 transition-colors ${dirty ? "bg-accent-soft" : "bg-object"}`}>
          <p className="text-sm font-medium text-ink">{dirty ? "Unsaved changes." : "Change a rule above to try it."}</p>
          <Field aria-label="What changed (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="What changed? e.g. Owner now accepts 3 dogs" className="mt-2 bg-panel" />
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
      </section>

      {versions.length > 0 && (
        <section>
          <h3 className="text-base font-semibold">History.</h3>
          <p className="mt-0.5 text-sm text-muted">Old versions stay, so every past answer can be explained.</p>
          <ol className="mt-2 flex flex-col gap-1 text-sm">
            {versions.map((v) => (
              <li key={v.version} className={`flex gap-3 rounded-object px-3 py-2.5 ${v.active ? "bg-object" : ""}`}>
                <span className="w-7 shrink-0 font-semibold text-ink tnum">v{v.version}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-ink">{v.changeNote ?? (v.version === 1 ? "Original settings" : "Settings changed")}</span>
                  <span className="text-xs text-muted">
                    {v.active ? "In use · " : ""}
                    {v.changedBy} · {new Date(v.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={value} onClick={() => onChange(!value)} className="flex items-center justify-between rounded-full bg-object py-2 pl-4 pr-2 text-left transition-colors hover:bg-object-2">
      <span className="font-medium text-ink">{label}</span>
      <span className={`relative h-7 w-12 rounded-full transition-colors ${value ? "bg-accent" : "bg-[#c9d1de]"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${value ? "translate-x-6" : "translate-x-1"}`} />
      </span>
    </button>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div>
      <span className="font-medium text-ink">{label}</span>
      <div className="mt-2 grid grid-flow-col gap-1 rounded-full bg-object p-1" role="radiogroup" aria-label={label}>
        {options.map(([v, l]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={`rounded-full px-3 py-1.5 transition-colors ${value === v ? "bg-ink text-white" : "text-body hover:bg-object-2"}`}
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
      <span className="flex h-10 items-center rounded-full bg-object px-4 focus-within:outline-2 focus-within:outline-accent">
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
