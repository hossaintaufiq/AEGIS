import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-4 text-center">
      <div><p className="text-5xl font-semibold text-accent">404</p><h1 className="mt-3 text-xl font-semibold">We could not find that page</h1><p className="mt-2 text-sm text-muted">It may have moved, or the address may be wrong.</p>
        <Button asChild variant="primary" className="mt-5"><Link href="/">Go to the start</Link></Button></div>
    </main>
  );
}
