"use client";

import { useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const EVIDENCE = {
  e_101: "09:31  login.failed  first of 60 failures for account u_4821",
  e_161: "09:38  login.success  same account, device never seen before",
  e_162: "09:39  account.email_changed  from the new session",
} as const;
type EvidenceId = keyof typeof EVIDENCE;

const CLAIMS: { text: string; id: EvidenceId }[] = [
  { text: "Someone tried many passwords on one account.", id: "e_101" },
  { text: "Then a login succeeded from a new device.", id: "e_161" },
  { text: "Then the account's email was changed.", id: "e_162" },
];

/** An illustrative case the visitor decides. It shows the two promises: cited claims, human approval. */
export function CaseReplay() {
  const [open, setOpen] = useState<EvidenceId>("e_161");
  const [decision, setDecision] = useState<"approved" | "rejected" | null>(null);

  return (
    <section aria-label="Example case" className="rounded-2xl border border-line-strong bg-surface shadow-2xl shadow-black/30">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
        <p className="font-semibold">Likely account takeover</p>
        <p className="text-xs text-muted">Illustrative example. Click an event number.</p>
      </div>
      <div className="space-y-4 p-5">
        <ul className="space-y-2">
          {CLAIMS.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 text-sm">
              <span>{c.text}</span>
              <button type="button" onClick={() => setOpen(c.id)} aria-pressed={open === c.id}
                className={cn("min-h-11 shrink-0 rounded-md border px-2.5 font-mono text-xs", open === c.id ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-muted hover:text-fg")}>
                {c.id}
              </button>
            </li>
          ))}
        </ul>
        <p aria-live="polite" className="rounded-md bg-raised px-3 py-2 font-mono text-xs leading-relaxed text-muted">{EVIDENCE[open]}</p>

        <div className={cn("rounded-xl border p-4", decision === "approved" ? "border-ok/50 bg-ok-soft" : decision === "rejected" ? "border-line-strong" : "border-warn/50 bg-warn-soft")}>
          <p className="text-sm font-semibold">Proposed: end all sessions for u_4821</p>
          <p className="mt-1 text-sm text-muted">The customer has to log in again. Nothing is deleted.</p>
          <div aria-live="polite">
            {decision === null ? (
              <>
                <p className="mt-3 text-sm">Nothing happens until you decide.</p>
                <div className="mt-2 flex gap-2">
                  <Button variant="primary" size="lg" onClick={() => setDecision("approved")}><Check className="size-4" aria-hidden />Approve</Button>
                  <Button variant="outline" size="lg" onClick={() => setDecision("rejected")}><X className="size-4" aria-hidden />Reject</Button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-3 text-sm">{decision === "approved"
                  ? "Approved by you. In the product, the action runs once, the result is checked and both are written to the audit log."
                  : "Rejected. Nothing changed, and your decision is written to the audit log."}</p>
                <Button variant="ghost" size="sm" className="mt-2" onClick={() => setDecision(null)}><RotateCcw className="size-3.5" aria-hidden />Start again</Button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
