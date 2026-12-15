import { NextResponse, type NextRequest } from "next/server";
import { findDocumentByHash } from "@/lib/document-lookup";
import { isSha256Hex } from "@/lib/pdf-blob";
import { getSessionUser } from "@/lib/session";

/** Lets the browser skip uploading a PDF the user already has: GET /api/pdf/lookup?sha256=<hex>. */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const hash = req.nextUrl.searchParams.get("sha256") ?? "";
  if (!isSha256Hex(hash)) {
    return NextResponse.json({ error: "Invalid sha256" }, { status: 400 });
  }

  return NextResponse.json({ document: await findDocumentByHash(user.id, hash) });
}
