"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { demoAccounts } from "@/data";
import { authService } from "@/services/auth";
import { useApp } from "@/stores/app-store";
import { Button } from "@/components/ui/button";

interface Step { title: string; body: string; portal: "client" | "admin"; path: string; role?: "client_admin" | "approver" | "super_admin" }

/** The investor walkthrough. Each step opens a real screen; nothing is mocked beyond the dataset. */
const STEPS: Step[] = [
  { title: "1. The picture, in one screen", body: "Every number here is computed from the same records as the rest of the product. The posture score even lists exactly what lowered it.", portal: "client", path: "" },
  { title: "2. An incident, explained", body: "AEGIS says what happened in plain language, links every sentence to evidence, weighs competing explanations, and states what it does not know.", portal: "client", path: "/incidents" },
  { title: "3. A person stays in control", body: "Agents can only propose. Policy decides who approves, and the requester can never approve their own action.", portal: "client", path: "/approvals" },
  { title: "4. Watch it work", body: "Start any scenario. It runs on its own, then stops and waits for a real approval. Try the two-approver one.", portal: "client", path: "/simulation" },
  { title: "5. You set the rules", body: "Approval rules by action and asset criticality, plus a kill switch that stops every agent action immediately.", portal: "client", path: "/policies" },
  { title: "6. Everything is on the record", body: "Every action by a person, an agent or the system, with the approval that allowed it. Entries cannot be edited.", portal: "client", path: "/audit" },
  { title: "7. The platform side", body: "Super Admin sees client metadata only. Use the isolation probe to try to read another client's data. Then start a support session to see what controlled access looks like.", portal: "admin", path: "/isolation", role: "super_admin" },
];

export function GuidedDemo() {
  const g = useApp((s) => s.guided);
  const setGuided = useApp((s) => s.setGuided);
  const session = useApp((s) => s.session);
  const hydrated = useApp((s) => s.hydrated);
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "d") { e.preventDefault(); const s = useApp.getState().guided; setGuided({ active: !s.active, step: 0 }); }
      if (e.key === "Escape" && useApp.getState().guided.active && !document.querySelector("[role=dialog]")) setGuided({ active: false, step: 0 });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setGuided]);

  const step = STEPS[g.step];
  // Opening the demo while signed out signs in as the Client Admin, then lands on the first step.
  useEffect(() => {
    if (!g.active || !hydrated) return;
    const st = useApp.getState();
    if (!st.session) {
      const acct = demoAccounts(st.db).find((a) => a.role === "client_admin")!;
      authService.establish(st.db.users.find((u) => u.email === acct.email)!.id);
    }
  }, [g.active, hydrated]);

  useEffect(() => {
    if (!g.active || !session || !hydrated) return;
    const st = useApp.getState();
    const slug = (id: string | null) => st.db.tenants.find((t) => t.id === id)?.slug ?? "";
    if (step.portal === "admin") {
      if (session.role !== "super_admin" || session.supportSessionId) { const sa = st.db.users.find((u) => u.id === "usr_ad1")!; authService.switchTo(sa.id); }
      router.push(`/admin${step.path}`);
    } else {
      if (session.role === "super_admin" || session.role === "platform_support") {
        const acct = demoAccounts(st.db).find((a) => a.role === "client_admin")!;
        const u = st.db.users.find((x) => x.email === acct.email)!;
        authService.switchTo(u.id);
        router.push(`/t/${slug(u.tenantId)}${step.path}`);
      } else router.push(`/t/${slug(session.tenantId)}${step.path}`);
    }
    // Navigate only when the step changes or the demo starts, not on every session update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.active, g.step, hydrated, !!session]);

  if (!g.active || !step) return null;
  const last = g.step === STEPS.length - 1;
  return (
    <aside aria-label="Guided demo" className="fixed bottom-4 left-4 z-[85] w-[min(380px,calc(100vw-2rem))] rounded-xl border border-accent/50 bg-surface p-4 shadow-2xl">
      <div className="flex items-start justify-between gap-2"><p className="text-xs font-medium text-accent">Guided demo, step {g.step + 1} of {STEPS.length}</p><button onClick={() => setGuided({ active: false, step: 0 })} aria-label="Close guided demo" className="text-dim hover:text-fg"><X className="size-4" /></button></div>
      <h2 className="mt-1 font-semibold">{step.title}</h2>
      <p className="mt-1.5 text-sm text-muted">{step.body}</p>
      <div className="mt-3 flex items-center justify-between">
        <Button size="sm" variant="ghost" disabled={g.step === 0} onClick={() => setGuided({ active: true, step: g.step - 1 })}><ChevronLeft className="size-4" aria-hidden />Back</Button>
        <div className="flex gap-1" aria-hidden>{STEPS.map((_, i) => <span key={i} className={`size-1.5 rounded-full ${i === g.step ? "bg-accent" : "bg-line-strong"}`} />)}</div>
        {last ? <Button size="sm" variant="primary" onClick={() => setGuided({ active: false, step: 0 })}>Finish</Button> : <Button size="sm" variant="primary" onClick={() => setGuided({ active: true, step: g.step + 1 })}>Next<ChevronRight className="size-4" aria-hidden /></Button>}
      </div>
      <p className="mt-2 text-[11px] text-dim">Ctrl/Cmd+Shift+D toggles this tour. Esc closes it.</p>
    </aside>
  );
}
