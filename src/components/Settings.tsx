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
    void fetch(`/api/settings?clientId=${policy.clientId}`).then(async (r) => {
      if (r.ok) setVersions((await r.json()).versions);
    });
  }, [policy.clientId, policy.version]);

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
    <div className="flex flex-col gap-8">
      <section>
        <p className="text-sm leading-relaxed text-body">
          <span className="font-semibold text-ink">{policy.clientName}</span>, version {policy.version}. Stored in the database; code reads them on every message. Change one and send the same message again.
        </p>

        <div className="mt-6 flex flex-col gap-5 text-sm">
          <Toggle label="Pets allowed" value={draft.petsAllowed} onChange={(v) => set("petsAllowed", v)} />

          <fieldset disabled={!draft.petsAllowed} className="flex flex-col gap-5 transition-opacity disabled:opacity-40">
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
                      className={`rounded-full border px-3.5 py-1.5 capitalize transition-[background-color,transform] active:scale-95 ${on ? "border-accent bg-accent-soft text-accent-strong" : "border-line text-body hover:bg-object"}`}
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

        {dirty && (
        <div className="pop mt-6 rounded-object bg-accent-soft p-4">
          <p className="text-sm font-medium text-ink">Unsaved changes</p>
          <Field aria-label="What changed (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="What changed? e.g. Owner now accepts 3 dogs" className="mt-2" />
          <div className="mt-3 flex items-center gap-2">
            <Button onClick={save} disabled={!dirty || busy}>
              {busy ? "Saving…" : `Save as version ${policy.version + 1}`}
            </Button>
            <Button variant="ghost" onClick={() => setDraft(pick(policy))}>
              Undo
            </Button>
          </div>
          {error && <p className="mt-2 text-sm text-bad">{error}</p>}
        </div>
        )}
      </section>

      {versions.length > 0 && (
        <section>
          <h3 className="text-base font-semibold">History</h3>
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
    <button type="button" role="switch" aria-checked={value} onClick={() => onChange(!value)} className="flex items-center justify-between rounded-full border border-line py-2 pl-4 pr-2 text-left transition-colors hover:bg-object">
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
      <div className="mt-2 grid grid-flow-col gap-1 rounded-full border border-line p-1" role="radiogroup" aria-label={label}>
        {options.map(([v, l]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={`rounded-full px-3 py-1.5 transition-colors ${value === v ? "bg-accent-soft font-medium text-accent-strong" : "text-body hover:bg-object"}`}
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
      <span className="flex h-10 items-center rounded-full border border-line px-4 focus-within:border-accent">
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
