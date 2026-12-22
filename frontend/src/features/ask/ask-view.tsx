"use client";

import Link from "next/link";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { useAction } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { ASK_QUESTIONS, askService, type AskAnswer } from "@/services/workspace";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { PageHeader } from "@/components/shared/common";

interface Turn { q: string; a: AskAnswer }

export function AskView({ slug }: { slug: string }) {
  const ctx = useTenantCtx()!;
  const [turns, setTurns] = useState<Turn[]>([]);
  const { run, busy } = useAction();
  const ask = async (id: string, text: string) => { const r = await run(() => askService.answer(ctx, id, slug)); if (r.ok) setTurns((t) => [...t, { q: text, a: r.value }]); };
  return (
    <>
      <PageHeader title="Ask AEGIS" description="Ask about your own environment in plain language. Every answer cites the records it came from." />
      <div role="note" className="mb-4 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">Demo mode: answers are scripted against your real demo data for the suggested questions below. There is no live language model here, and AEGIS never answers from outside your organization.</div>
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card className="self-start p-3"><h2 className="px-1 pb-2 text-sm font-semibold">Suggested questions</h2>
          <ul className="space-y-1.5">{ASK_QUESTIONS.map((q) => <li key={q.id}><Button variant="outline" className="h-auto w-full justify-start whitespace-normal py-2 text-left" disabled={busy} onClick={() => ask(q.id, q.text)}><Sparkles className="size-4 shrink-0 text-accent" aria-hidden />{q.text}</Button></li>)}</ul></Card>
        <div className="space-y-3" aria-live="polite">
          {turns.length === 0 && <div className="rounded-xl border border-dashed border-line-strong p-10 text-center text-sm text-muted">Pick a question to begin.</div>}
          {turns.map((t, i) => (
            <div key={i} className="space-y-2"><p className="ml-auto w-fit max-w-lg rounded-2xl rounded-br-sm bg-accent-soft px-4 py-2 text-sm text-accent">{t.q}</p>
              <Card className="p-4"><p className="text-sm">{t.a.text}</p>{t.a.citations.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3"><span className="text-xs text-dim">Sources:</span>{t.a.citations.map((c) => <Link key={c.href} href={c.href} className="rounded-md bg-raised px-2 py-0.5 font-mono text-xs text-accent hover:underline">{c.label}</Link>)}</div>}</Card></div>
          ))}
        </div>
      </div>
    </>
  );
}
