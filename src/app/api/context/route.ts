import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { getWorkspaceContext } from "@/lib/studio-data";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ctx = await getWorkspaceContext(user.id);
  return NextResponse.json(ctx);
}
