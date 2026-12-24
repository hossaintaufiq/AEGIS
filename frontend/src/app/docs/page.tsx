import Link from "next/link";
import { DOCS } from "@/features/docs/content";

export const metadata = { title: "Documentation" };

export default function DocsHome() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Documentation</h1>
      <p className="mt-2 text-base text-muted">How to use the demo and how AEGIS will connect to your systems.</p>
      <ul className="mt-8 divide-y divide-line border-y border-line">
        {DOCS.map((d) => (
          <li key={d.slug}>
            <Link href={`/docs/${d.slug}`} className="block py-5 hover:bg-raised">
              <span className="block text-lg font-semibold text-accent">{d.title}</span>
              <span className="block text-sm text-muted">{d.summary}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
