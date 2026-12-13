import { KnowledgeGraphClient } from "@/components/insights/KnowledgeGraphClient";
import { requireSessionUser } from "@/lib/session";
import { getInsightsData } from "@/lib/studio-data";

export default async function KnowledgeGraphPage() {
  const user = await requireSessionUser();
  const data = await getInsightsData(user.id);
  return <KnowledgeGraphClient initialNodes={data.nodes} />;
}
