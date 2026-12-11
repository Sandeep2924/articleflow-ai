import { NextRequest, NextResponse } from "next/server";
import { ArticleRow, mapArticleRow } from "@/lib/articles";
import { getDb } from "@/lib/db";
import { getEnvConfig } from "@/lib/env";
import {
  countWords,
  n8nWebhookCallbackSchema,
  safeErrorResponse,
  verifyTimingSafeSecret,
  verifyWebhookSignature,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  try {
    const { n8nWebhookSecret } = getEnvConfig();
    if (!n8nWebhookSecret) {
      return NextResponse.json(
        { error: "Webhook authentication is not configured." },
        { status: 503 }
      );
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > 262144) {
      return NextResponse.json(
        { error: "Webhook payload too large." },
        { status: 413 }
      );
    }

    const providedSecret = request.headers.get("x-n8n-webhook-secret");
    const signature = request.headers.get("x-articleflow-signature");
    const timestamp = request.headers.get("x-articleflow-timestamp");

    const secretValid = verifyTimingSafeSecret(
      providedSecret,
      n8nWebhookSecret
    );
    const sigValid = signature
      ? verifyWebhookSignature(rawBody, signature, timestamp, n8nWebhookSecret)
      : false;

    if (!secretValid && !sigValid) {
      return NextResponse.json(
        { error: "Invalid webhook credentials." },
        { status: 401 }
      );
    }

    let json: unknown;
    try {
      json = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const parsed = n8nWebhookCallbackSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid webhook callback data.",
        },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    const db = await getDb();

    const updated = await db.query<ArticleRow>(
      `UPDATE articles
       SET title = $1,
           content = $2,
           summary = $3,
           word_count = $4,
           model = COALESCE($5, model),
           provider = 'n8n',
           workflow_status = $6,
           workflow_execution_id = COALESCE($7, workflow_execution_id),
           error_message = $8,
           updated_at = NOW()
       WHERE id = $9 AND user_id = $10
       RETURNING *`,
      [
        payload.title,
        payload.content,
        payload.summary ?? "",
        countWords(payload.content),
        payload.model ?? null,
        payload.status,
        payload.workflowExecutionId ?? null,
        payload.errorMessage ?? null,
        payload.articleId,
        payload.userId,
      ]
    );

    if (updated.rows.length === 0) {
      return NextResponse.json(
        { error: "Target article not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      received: true,
      article: mapArticleRow(updated.rows[0]),
    });
  } catch (err) {
    return safeErrorResponse(err, "Unable to process webhook callback.");
  }
}
