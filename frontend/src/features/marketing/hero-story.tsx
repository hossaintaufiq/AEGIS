"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SceneHandle, Stage } from "./scene";

const BEATS = [
  { stage: 1, time: "09:31", title: "The attack starts", text: "Someone fires password after password at a customer account.", log: "login.failed  x60  account u_4821", tone: "text-crit" },
  { stage: 2, time: "09:38", title: "A rule catches it", text: "A login succeeds from a new device. A fixed rule raises the alarm in the open.", log: "rule fired: many_failures_then_success", tone: "text-warn" },
  { stage: 3, time: "09:39", title: "The agents hunt", text: "Command sends specialists to check the address, the device and the account. Every finding cites an event.", log: "evidence: e_101, e_161, e_162", tone: "text-accent" },
] as const;

export function HeroStory() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<SceneHandle | null>(null);
  const [stage, setStage] = useState<Stage>(0);
  const [approved, setApproved] = useState(false);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let dead = false;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Three.js loads after the text is on screen. Without WebGL the page stays fully readable.
    import("./scene").then(({ createScene }) => {
      if (dead || !canvas.current) return;
      try { scene.current = createScene(canvas.current, still); setReady(true); } catch { /* no WebGL */ }
    });
    return () => { dead = true; scene.current?.dispose(); scene.current = null; };
  }, []);

  useEffect(() => { scene.current?.set(stage, approved); }, [stage, approved, ready]);
  useEffect(() => { scene.current?.setPaused(paused); }, [paused, ready]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setStage(Number((e.target as HTMLElement).dataset.stage) as Stage); }),
      { rootMargin: "-50% 0px -50% 0px" },
    );
    root.current?.querySelectorAll("[data-stage]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const panel = "max-w-md rounded-2xl border border-line-strong bg-bg/80 p-6 backdrop-blur-md";
  const beat = "mx-auto flex min-h-[100svh] max-w-6xl items-end px-4 pb-20 sm:px-8 lg:items-center lg:pb-0";

  return (
    <div ref={root} className="relative border-b border-line">
      <div className="sticky top-16 h-[calc(100svh-4rem)] overflow-hidden" aria-hidden>
        <div className="login-grid absolute inset-0" />
        <canvas ref={canvas} className="absolute inset-0 size-full" />
      </div>

      <div className="relative -mt-[calc(100svh-4rem)]">
        <section data-stage="0" className={cn(beat, "min-h-[calc(100svh-4rem)]")}>
          <div className="max-w-xl">
            <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight [text-shadow:0_2px_24px_#050914] sm:text-6xl lg:text-7xl">AI hunts the attack. You give the order.</h1>
            <p className="mt-5 max-w-lg text-lg text-muted [text-shadow:0_1px_12px_#050914]">AEGIS is AI cyber defence that shows evidence for every finding and changes nothing without your approval.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild variant="primary" size="lg"><Link href="/login">Try demo</Link></Button>
              <Button asChild variant="outline" size="lg"><Link href="/docs">Read the docs</Link></Button>
            </div>
            <p className="mt-6 flex items-center gap-2 text-sm text-muted"><ChevronDown className="size-4 text-accent" aria-hidden />Scroll to watch an attack. Simulated.</p>
          </div>
        </section>

        {BEATS.map((b) => (
          <section key={b.stage} data-stage={b.stage} className={beat}>
            <div className={panel}>
              <p className={cn("tabular font-mono text-sm", b.tone)}>{b.time}</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight">{b.title}</h2>
              <p className="mt-3 text-base text-muted">{b.text}</p>
              <p className={cn("mt-4 rounded-md bg-raised px-3 py-2 font-mono text-xs", b.tone)}>{b.log}</p>
            </div>
          </section>
        ))}

        <section data-stage="4" className={beat}>
          <div className={cn(panel, approved ? "border-ok" : "border-warn")}>
            <p className={cn("tabular font-mono text-sm", approved ? "text-ok" : "text-warn")}>{approved ? "Blocked" : "09:40, waiting for you"}</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">{approved ? "You gave the order" : "Everything waits for you"}</h2>
            <div aria-live="polite">
              <p className="mt-3 text-base text-muted">{approved
                ? "The shield closes and the address is blocked for one hour. The action is checked and written to the audit log."
                : "AEGIS proposes blocking the attacking address for one hour. It will not act until a person approves."}</p>
              {approved
                ? <div className="mt-5 flex flex-wrap gap-2"><Button asChild variant="primary" size="lg"><Link href="/login">Try demo</Link></Button><Button variant="ghost" size="lg" onClick={() => setApproved(false)}><RotateCcw className="size-4" aria-hidden />Replay</Button></div>
                : <Button variant="primary" size="lg" className="mt-5" onClick={() => setApproved(true)}><Check className="size-4" aria-hidden />Approve the block</Button>}
            </div>
          </div>
        </section>
      </div>

      {ready && (
        <div className="pointer-events-none sticky bottom-3 -mt-14 flex h-14 items-start justify-end px-4">
          <Button variant="outline" size="icon" className="pointer-events-auto size-11 bg-bg/80" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play animation" : "Pause animation"}>
            {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
          </Button>
        </div>
      )}
    </div>
  );
}
