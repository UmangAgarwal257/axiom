import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { MAX_PDF_BYTES, pdfBlobFolder } from "@/lib/pdf-blob";
import { getSessionUser } from "@/lib/session";
import { isBlobConfigured } from "@/lib/storage";

/**
 * Issues short-lived tokens that let the browser upload a PDF straight to
 * Vercel Blob, so large files never pass through a serverless request body.
 */
export async function POST(req: Request) {
  if (!isBlobConfigured()) {
    return NextResponse.json({ error: "Direct uploads are not configured" }, { status: 404 });
  }

  try {
    const body = (await req.json()) as HandleUploadBody;
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        const user = await getSessionUser();
        if (!user) throw new Error("Unauthorized");
        if (!pathname.startsWith(pdfBlobFolder(user.id)) || !pathname.toLowerCase().endsWith(".pdf")) {
          throw new Error("Invalid upload path");
        }
        return {
          allowedContentTypes: ["application/pdf"],
          maximumSizeInBytes: MAX_PDF_BYTES,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload not allowed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
