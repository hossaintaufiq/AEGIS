import type { ReactNode } from "react";
import Link from "next/link";
import { AGENTS, AGENT_ORDER } from "@/config/agents";

export interface Doc { slug: string; title: string; summary: string; body: ReactNode }

const Table = ({ head, rows }: { head: string[]; rows: string[][] }) => (
  <div tabIndex={0} className="scroll-thin overflow-x-auto">
    <table className="w-full min-w-md text-left">
      <thead><tr>{head.map((h) => <th key={h} className="border-b border-line-strong py-2 pr-4 font-semibold text-fg">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className="border-b border-line py-2 pr-4 align-top">{c}</td>)}</tr>)}</tbody>
    </table>
  </div>
);
const Code = ({ children }: { children: string }) => <pre tabIndex={0} className="scroll-thin overflow-x-auto rounded-xl border border-line bg-surface p-4 font-mono text-xs leading-relaxed text-fg">{children}</pre>;
const Note = ({ children }: { children: ReactNode }) => <p className="rounded-lg border border-warn/40 bg-warn-soft px-4 py-3 text-fg">{children}</p>;
const A = ({ href, children }: { href: string; children: ReactNode }) => <Link href={href} className="text-accent underline">{children}</Link>;

export const DOCS: Doc[] = [
  {
    slug: "start", title: "Try the demo", summary: "Sign in and walk through one case.",
    body: (<>
      <Note>The demo runs entirely in your browser on simulated data. It performs no real scans or actions.</Note>
      <h2>Sign in</h2>
      <p>Open the <A href="/login">sign-in page</A>, pick a demo account and choose <strong>Sign in with SSO</strong>. The SSO is simulated, so there is nothing else to enter.</p>
      <h2>Walk through a case</h2>
      <ol>
        <li>As <strong>Client Admin</strong>, open the overview and read why the posture score is what it is.</li>
        <li>Open an incident. Follow the evidence links and read what AEGIS says it does not know.</li>
        <li>Switch to <strong>Approver</strong> from the account menu and approve a waiting action.</li>
        <li>Switch back to <strong>Client Admin</strong> and find the decision in the audit log.</li>
      </ol>
      <p>Press <code>Ctrl/Cmd + Shift + D</code> for a guided tour, or <code>Ctrl/Cmd + K</code> to jump to any page. <strong>Reset demo</strong> in the account menu restores the starting state.</p>
    </>),
  },
  {
    slug: "how-it-works", title: "How AEGIS works", summary: "Detection, investigation, approval and action.",
    body: (<>
      <p>Rules detect, agents investigate, policy decides, a person approves and one executor acts. AEGIS reads copies of your events and never sits in your live traffic.</p>
      <h2>Case stages</h2>
      <p>New, gathering, investigating, proposing, waiting for approval, acting, checking, closed. A case can be handed to a person at any stage.</p>
      <h2>The agents</h2>
      <Table head={["Agent", "Job"]} rows={AGENT_ORDER.map((k) => [AGENTS[k].name, AGENTS[k].description])} />
      <h2>Limits</h2>
      <ul>
        <li>An agent can only propose actions from a fixed list.</li>
        <li>Text found in logs is treated as data, never as an instruction.</li>
        <li>A kill switch stops all actions for one organization or for everyone.</li>
      </ul>
    </>),
  },
  {
    slug: "connect", title: "Connect your system", summary: "SDK, log shipper and read-only connectors.",
    body: (<>
      <Note>This is the planned design. No live connector, SDK or ingestion endpoint is published yet, and names may change.</Note>
      <h2>Order of setup</h2>
      <ol>
        <li>Give written permission to monitor and agree how long data is kept.</li>
        <li>List your important systems and who may approve actions.</li>
        <li>Connect identity and cloud accounts with read-only access.</li>
        <li>Add the SDK or a log shipper.</li>
        <li>Run watch-only until you trust the results.</li>
        <li>Enable response actions one at a time, with a separate key.</li>
      </ol>
      <h2>Event format</h2>
      <p>Every source is converted to one shape. Your organization is set by the server from your API key, not by the event.</p>
      <Code>{`{
  "event_id": "e_161",
  "time": "2026-12-22T09:38:12Z",
  "type": "login.success",
  "actor":  { "user_id": "u_4821" },
  "source": { "ip": "203.0.113.42", "device_id": "d_new" },
  "target": { "asset": "web-login" },
  "outcome": "success"
}`}</Code>
      <p>Do not send passwords, card numbers or session tokens. Send user IDs instead of names or email addresses where you can.</p>
      <h2>Response actions</h2>
      <Table head={["Action", "Risk", "Default"]} rows={[
        ["Alert the security team", "None", "Automatic"],
        ["End a user's sessions", "Low", "One approval"],
        ["Block an IP for one hour", "Medium", "One approval"],
        ["Lock an account", "Medium", "One approval"],
        ["Remove admin rights", "High", "Two approvals"],
        ["Shut down servers or delete data", "Very high", "Not available"],
      ]} />
    </>),
  },
  {
    slug: "roles", title: "Roles and access", summary: "Who can see and approve what.",
    body: (<>
      <h2>Your team</h2>
      <Table head={["Role", "What they do"]} rows={[
        ["Client Admin", "Manages users, integrations, policies, settings and approvals"],
        ["Security Analyst", "Investigates incidents and requests actions. Cannot approve"],
        ["Approver", "Reviews incidents and approves or rejects actions"],
        ["Auditor", "Read-only, including the audit log and reports"],
      ]} />
      <h2>AEGIS staff</h2>
      <p>Staff see plans, counts and system health, not your incidents or events. To look inside your workspace they must start a support session with a reason and a time limit. It is read-only and appears in your audit log.</p>
    </>),
  },
];
