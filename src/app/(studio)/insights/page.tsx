import { Suspense } from "react";
import { InsightsClient } from "@/components/insights/InsightsClient";
import { requireSessionUser } from "@/lib/session";
import { getInsightsData } from "@/lib/studio-data";

export default async function InsightsPage() {
  const user = await requireSessionUser();
  const initialData = await getInsightsData(user.id);

  return (
    <Suspense fallback={<div className="py-16 text-center font-mono text-xs text-muted">Loading insights...</div>}>
      <InsightsClient initialData={initialData} />
    </Suspense>
  );
}
