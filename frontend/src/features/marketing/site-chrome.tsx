import Link from "next/link";
import { Logo } from "@/components/layout/shell";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
        <Link href="/" aria-label="AEGIS home"><Logo /></Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
          <div className="hidden items-center gap-1 md:flex">
            <Button asChild variant="ghost"><Link href="/#how">How it works</Link></Button>
            <Button asChild variant="ghost"><Link href="/#features">Features</Link></Button>
            <Button asChild variant="ghost"><Link href="/#connect">Integrate</Link></Button>
          </div>
          <Button asChild variant="ghost" className="px-2.5"><Link href="/docs">Docs</Link></Button>
          <Button asChild variant="ghost" className="px-2.5"><Link href="/login">Sign in</Link></Button>
          <Button asChild variant="primary"><Link href="/login">Try demo</Link></Button>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-6xl space-y-2 px-4 py-10 text-sm text-muted sm:px-8">
        <p>AEGIS is in development. The demo runs on simulated data, and every person and organization in it is fictional.</p>
        <p className="flex gap-4">
          <Link className="text-accent hover:underline" href="/docs">Documentation</Link>
          <Link className="text-accent hover:underline" href="/login">Try the demo</Link>
        </p>
      </div>
    </footer>
  );
}
