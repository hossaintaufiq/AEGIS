"use client";

import { ErrorState, Button } from "@/components/shared/ui";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-24">
      <ErrorState
        title="Something went wrong in this view"
        hint={error.message || "An unexpected error occurred. The simulated environment is unaffected."}
        action={<Button variant="primary" onClick={reset}>Try again</Button>}
      />
    </div>
  );
}
