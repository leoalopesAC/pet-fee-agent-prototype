import { Suspense } from "react";
import { hasAccess } from "@/server/guard";
import { loadState } from "@/server/state";
import { AccessGate } from "@/components/AccessGate";
import { Demo } from "@/components/Demo";

/** Reads the access cookie and the database, so it renders per request; Suspense lets Next send the shell first. */
async function Gate() {
  if (!(await hasAccess())) return <AccessGate />;
  return <Demo initial={await loadState()} />;
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center bg-tone-1 px-6">
          <p className="text-base text-body">Loading the demo clients and their pet rules…</p>
        </div>
      }
    >
      <Gate />
    </Suspense>
  );
}
