import Link from "next/link";
import { Timer } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Session ended" };

export default function SessionExpired() {
  return (
    <main className="grid min-h-screen place-items-center px-4 text-center">
      <div className="max-w-sm"><Timer className="mx-auto size-10 text-warn" aria-hidden /><h1 className="mt-4 text-xl font-semibold">Your session has ended</h1><p className="mt-2 text-sm text-muted">For your security you were signed out after a period of inactivity, or a time-boxed support session reached its limit.</p>
        <Button asChild variant="primary" className="mt-5"><Link href="/login">Sign in again</Link></Button></div>
    </main>
  );
}
