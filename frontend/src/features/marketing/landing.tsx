import Image from "next/image";
import Link from "next/link";
import { ArrowDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AGENTS } from "@/config/agents";
import type { AgentKey } from "@/domain/schemas";
import { CaseReplay } from "./case-replay";
import { HeroStory } from "./hero-story";
import { SiteFooter, SiteHeader } from "./site-chrome";

const wrap = "mx-auto max-w-6xl px-4 sm:px-8";
const h2 = "text-3xl font-semibold tracking-tight sm:text-4xl";
const lead = "mt-3 max-w-2xl text-base text-muted";

const STEPS = [
  { title: "Rules detect", text: "Fixed checks watch every event for known attack patterns. They give the same answer every time and cost no AI." },
  { title: "Agents investigate", text: "Only after an alarm. They gather events, build the timeline and say what they do not know." },
  { title: "Policy decides", text: "Plain code checks whether the proposed action is allowed and who has to approve it." },
  { title: "A person approves", text: "Your team sees the evidence, the impact and the undo plan, then says yes or no." },
  { title: "One executor acts", text: "The only part with permission to change anything. It re-checks the approval first." },
];

const WORKERS: AgentKey[] = ["sentinel", "investigator", "guardian", "oracle", "pathfinder", "recovery", "vulncore"];

const PROMISES = [
  { title: "No evidence, no claim", text: "Every sentence in a case links to a real event. A report that cites an event that does not exist is rejected." },
  { title: "No approval, no action", text: "Actions come from a fixed list. The AI cannot invent one, and it cannot run one." },
  { title: "No shared data", text: "Each organization sees only its own workspace. Our staff need a time-limited, read-only session that you can see." },
  { title: "No single point of failure for your site", text: "AEGIS reads copies of your events. It never sits in your traffic, so if it stops, your site keeps running." },
];

const FEATURES = [
  { title: "Investigate", items: ["Incidents with cited evidence and competing explanations", "Event search and raw event view", "Ask AEGIS, with cited answers", "Threat intelligence and vulnerability lists", "Asset inventory and dependency graph"] },
  { title: "Decide", items: ["Approval queue with impact and undo plan", "Two-person approval for high-impact actions", "Nobody can approve their own request", "Policy simulator", "Kill switch for all agent actions"] },
  { title: "Run your team", items: ["Client admin, analyst, approver and auditor roles", "Audit log with CSV export", "Reports", "Integration setup and onboarding checklist", "API keys, webhooks and data retention settings"] },
];

const SOURCES = [
  { name: "SDK or ingestion API", gives: "Logins, password resets, refunds, exports and other business events" },
  { name: "Log shipper", gives: "Web server and application logs, through Fluent Bit or Vector" },
  { name: "Cloud and identity, read-only", gives: "Audit logs and admin changes from your cloud and login provider" },
  { name: "Security tools", gives: "Alerts from your firewall, endpoint protection or SIEM" },
  { name: "Action permission, optional", gives: "A separate, narrow key to end sessions or block an IP. Off by default" },
];

const STAGES = [
  { when: "Working now", title: "Product demo", text: "Client and staff portals, approvals, policies, audit and four attack scenarios, on simulated data." },
  { when: "In development", title: "Version 1: live detection", text: "Two attack types on a real website: stolen logins and website probing, with AI investigation and approved response." },
  { when: "Planned", title: "Connect anyone", text: "Cloud and identity connectors, log shippers, vulnerability checks and private installation inside your own network." },
];

const FAQ = [
  { q: "Is this a firewall?", a: "No. A firewall filters traffic as it arrives. AEGIS reads copies of your events, investigates what happened and proposes a response. It can ask your firewall to block an address after someone approves." },
  { q: "Can the AI act on its own?", a: "Alerting your team is automatic. Anything that affects users or systems waits for approval, and the riskiest actions need two people." },
  { q: "Can I use it today?", a: "You can use the demo, which runs on simulated data. Live protection is still being built." },
  { q: "Which data do you never keep?", a: "Passwords, card numbers and session tokens. The design rejects or masks them as events arrive." },
];

export function Landing() {
  return (
    <div className="cyber min-h-screen">
      <SiteHeader />
      <main id="main">
        <HeroStory />

        <section id="how" className={`${wrap} scroll-mt-20 py-20`}>
          <h2 className={h2}>From alarm to response</h2>
          <p className={lead}>AI does the reading and reasoning. Plain code and people hold the authority.</p>
          <ol className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-5">
            {STEPS.map((s, i) => (
              <li key={s.title} className="bg-surface p-5">
                <p className="tabular font-mono text-sm text-accent">{i + 1}</p>
                <h3 className="mt-3 font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-y border-line bg-surface">
          <div className={`${wrap} py-20`}>
            <h2 className={h2}>One coordinator, seven specialists</h2>
            <p className={lead}>Each agent has one job, its own tools and limited permissions. They report to Command, which checks every report before the next step.</p>
            <div className="mt-10 flex flex-col items-center">
              <div className="w-full max-w-md rounded-2xl border border-accent bg-accent-soft p-5 text-center">
                <h3 className="text-lg font-semibold">{AGENTS.command.name}</h3>
                <p className="mt-1 text-sm text-muted">{AGENTS.command.description}</p>
              </div>
              <ArrowDown className="my-3 size-5 text-accent" aria-hidden />
              <ul className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {WORKERS.map((k) => (
                  <li key={k} className="rounded-xl border border-line bg-bg p-4">
                    <h3 className="font-semibold">{AGENTS[k].name}</h3>
                    <p className="text-xs text-accent">{AGENTS[k].role}</p>
                    <p className="mt-2 text-sm text-muted">{AGENTS[k].description}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className={`${wrap} py-20`}>
          <h2 className={h2}>What makes AEGIS different</h2>
          <p className={lead}>Plenty of tools raise alarms, and AI can write a confident summary of anything. AEGIS is designed around four rules so you can check its work.</p>
          <div className="mt-10 max-w-2xl"><CaseReplay /></div>
          <dl className="mt-10 border-t border-line">
            {PROMISES.map((p) => (
              <div key={p.title} className="grid gap-2 border-b border-line py-6 md:grid-cols-[1fr_1.3fr] md:gap-8">
                <dt className="text-xl font-semibold">{p.title}</dt>
                <dd className="text-base text-muted">{p.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="features" className="scroll-mt-20 border-y border-line bg-surface">
          <div className={`${wrap} py-20`}>
            <h2 className={h2}>One place for your security team</h2>
            <p className={lead}>Everything listed here works in the demo today, on simulated data.</p>
            <Image src="/screens/client-approvals-dark.png" width={1440} height={900} sizes="(min-width: 1152px) 1090px, 100vw" alt="Approvals screen showing two proposed actions, each with its impact, undo plan and approve and reject buttons" className="mt-10 h-auto w-full rounded-xl border border-line-strong" />
            <div className="mt-10 grid gap-8 md:grid-cols-3">
              {FEATURES.map((g) => (
                <div key={g.title}>
                  <h3 className="text-lg font-semibold">{g.title}</h3>
                  <ul className="mt-3 space-y-2 text-sm text-muted">{g.items.map((i) => <li key={i}>{i}</li>)}</ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="connect" className={`${wrap} scroll-mt-20 py-20`}>
          <h2 className={h2}>Connect it to what you already run</h2>
          <p className={lead}>Add our SDK to your application, or let us integrate your systems with you. Access starts read-only. These connections are in development.</p>
          <div className="mt-10 grid items-start gap-8 lg:grid-cols-2">
            <ul className="divide-y divide-line border-y border-line">
              {SOURCES.map((s) => (
                <li key={s.name} className="py-4">
                  <h3 className="font-semibold">{s.name}</h3>
                  <p className="text-sm text-muted">{s.gives}</p>
                </li>
              ))}
            </ul>
            <figure className="overflow-hidden rounded-2xl border border-line bg-surface">
              <figcaption className="border-b border-line px-5 py-3 text-sm text-muted">Proposed SDK call. Not published yet.</figcaption>
              <pre tabIndex={0} className="scroll-thin overflow-x-auto p-5 font-mono text-xs leading-relaxed">{`aegis.track("login.failed", {
  actor:  { user_id: "u_4821" },
  source: { ip: request.ip, device_id },
  target: { asset: "web-login" },
});`}</pre>
            </figure>
          </div>
          <Button asChild variant="outline" size="lg" className="mt-8"><Link href="/docs/connect">See the integration guide</Link></Button>
        </section>

        <section className="border-y border-line bg-surface">
          <div className={`${wrap} py-20`}>
            <h2 className={h2}>Where we are</h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {STAGES.map((s, i) => (
                <li key={s.title} className={i === 0 ? "border-t-2 border-ok pt-4" : i === 1 ? "border-t-2 border-accent pt-4" : "border-t-2 border-line-strong pt-4"}>
                  <p className="text-sm text-muted">{s.when}</p>
                  <h3 className="mt-1 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm text-muted">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={`${wrap} py-20`}>
          <h2 className={h2}>Questions</h2>
          <div className="mt-8 max-w-3xl border-t border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group border-b border-line">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-medium">{f.q}<Plus className="size-4 shrink-0 text-accent transition-transform group-open:rotate-45" aria-hidden /></summary>
                <p className="pb-5 text-sm text-muted">{f.a}</p>
              </details>
            ))}
          </div>
          <div className="mt-16 rounded-2xl border border-line-strong bg-surface p-8 sm:p-12">
            <h2 className={h2}>See a case from start to finish</h2>
            <p className={lead}>Sign in with a demo role, open an incident, approve the response and check the audit log.</p>
            <Button asChild variant="primary" size="lg" className="mt-6"><Link href="/login">Try demo</Link></Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
