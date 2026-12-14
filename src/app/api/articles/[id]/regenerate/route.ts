import { NextRequest, NextResponse } from "next/server";
import { generateArticleContent } from "@/lib/ai";
import { ArticleRow, mapArticleRow } from "@/lib/articles";
import { getOrCreatePublicSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getEnvConfig } from "@/lib/env";
import {
  checkRateLimit,
  safeErrorResponse,
  verifyCsrfAndOrigin,
} from "@/lib/security";

interface RouteContext {
  params: { id: string };
}

interface UserSettingsRow {
  preferred_model: string;
  preferred_tone: string;
  target_word_count: number;
  temperature: number;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    if (!verifyCsrfAndOrigin(request)) {
      return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
    }

    const session = await getOrCreatePublicSession(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { rateLimitGenerateMax, rateLimitWindowMs } = getEnvConfig();
    const rate = checkRateLimit(
      `generate:${session.sub}`,
      rateLimitGenerateMax,
      rateLimitWindowMs
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please wait before regenerating." },
        { status: 429 }
      );
    }

    const db = await getDb();
    const existingRes = await db.query<ArticleRow>(
      "SELECT * FROM articles WHERE id = $1 AND user_id = $2",
      [context.params.id, session.sub]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    const userRes = await db.query<UserSettingsRow>(
      `SELECT preferred_model, preferred_tone, target_word_count, temperature
       FROM users WHERE id = $1`,
      [session.sub]
    );
    const settings = userRes.rows[0];

    const generated = await generateArticleContent({
      articleId: existing.id,
      userId: session.sub,
      topic: existing.topic,
      model: settings?.preferred_model ?? existing.model,
      tone: settings?.preferred_tone ?? "informative",
      targetWordCount: settings?.target_word_count ?? 500,
      temperature: Number(settings?.temperature ?? 0.7),
    });

    const updated = await db.query<ArticleRow>(
      `UPDATE articles
       SET title = $1,
           content = $2,
           summary = $3,
           word_count = $4,
           model = $5,
           provider = $6,
           workflow_status = 'completed',
           workflow_execution_id = $7,
           error_message = NULL,
           updated_at = NOW()
       WHERE id = $8 AND user_id = $9
       RETURNING *`,
      [
        generated.title,
        generated.content,
        generated.summary,
        generated.wordCount,
        generated.model,
        generated.provider,
        generated.workflowExecutionId ?? null,
        existing.id,
        session.sub,
      ]
    );

    return NextResponse.json({ article: mapArticleRow(updated.rows[0]) });
  } catch (err) {
    return safeErrorResponse(err, "Unable to regenerate article.");
  }
}
