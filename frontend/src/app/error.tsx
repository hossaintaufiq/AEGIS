"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center px-4 text-center" role="alert">
      <div><h1 className="text-xl font-semibold">Something went wrong</h1><p className="mt-2 max-w-sm text-sm text-muted">The page hit an unexpected problem. Your demo data is safe. Try again, or reset the demo from the account menu.</p>
        <div className="mt-5 flex justify-center gap-2"><Button variant="primary" onClick={reset}>Try again</Button><Button variant="outline" asChild><Link href="/">Go to the start</Link></Button></div></div>
    </main>
  );
}
