import Link from "next/link";
import { EmptyState } from "@/components/shared/ui";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-24">
      <EmptyState
        title="This page does not exist"
        hint="Return to the Security Operations Center."
        action={<Link href="/" className="inline-flex h-8 items-center rounded-md bg-accent px-3 text-[13px] font-semibold text-base">Go to Overview</Link>}
      />
    </div>
  );
}
