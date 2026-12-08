import { StudioShell } from "@/components/studio/StudioShell";
import { requireSessionUser } from "@/lib/session";

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSessionUser();
  return <StudioShell user={user}>{children}</StudioShell>;
}
