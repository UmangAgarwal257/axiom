import { Suspense } from "react";
import { InsightsClient } from "@/components/insights/InsightsClient";

export default function InsightsPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center font-mono text-xs text-muted">Loading insights...</div>}>
      <InsightsClient />
    </Suspense>
  );
}
