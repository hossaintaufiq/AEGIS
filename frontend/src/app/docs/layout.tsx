import Link from "next/link";
import { DOCS } from "@/features/docs/content";
import { SiteFooter, SiteHeader } from "@/features/marketing/site-chrome";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-8 px-4 py-10 sm:px-8 md:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label="Documentation" className="md:sticky md:top-24 md:self-start">
          <ul className="flex flex-wrap gap-1 md:flex-col">
            <li><Link href="/docs" className="flex min-h-11 items-center rounded-md px-3 text-sm font-semibold hover:bg-raised">Documentation</Link></li>
            {DOCS.map((d) => <li key={d.slug}><Link href={`/docs/${d.slug}`} className="flex min-h-11 items-center rounded-md px-3 text-sm text-muted hover:bg-raised hover:text-fg">{d.title}</Link></li>)}
          </ul>
        </nav>
        <main id="main">{children}</main>
      </div>
      <SiteFooter />
    </div>
  );
}
