import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { generateArticleContent } from "@/lib/ai";
import { ArticleRow, mapArticleRow } from "@/lib/articles";
import { getOrCreatePublicSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getEnvConfig } from "@/lib/env";
import {
  checkRateLimit,
  generateArticleSchema,
  parseJsonWithSizeLimit,
  safeErrorResponse,
  verifyCsrfAndOrigin,
} from "@/lib/security";

interface UserSettingsRow {
  preferred_model: string;
  preferred_tone: string;
  target_word_count: number;
  temperature: number;
}

export async function POST(request: NextRequest) {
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
        {
          error:
            "Rate limit exceeded for article generation. Please wait a moment before trying again.",
        },
        { status: 429 }
      );
    }

    const { data, error } = await parseJsonWithSizeLimit(request, 16384);
    if (error) return error;

    const parsed = generateArticleSchema.safeParse(data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid article topic input.",
        },
        { status: 400 }
      );
    }

    const db = await getDb();
    const userRes = await db.query<UserSettingsRow>(
      `SELECT preferred_model, preferred_tone, target_word_count, temperature
       FROM users WHERE id = $1`,
      [session.sub]
    );
    const settings = userRes.rows[0];
    if (!settings) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const articleId = crypto.randomUUID();
    const model = parsed.data.model ?? settings.preferred_model;
    const tone = parsed.data.tone ?? settings.preferred_tone;
    const targetWordCount =
      parsed.data.targetWordCount ?? settings.target_word_count;
    const temperature = Number(settings.temperature ?? 0.7);

    // Insert initial processing record
    await db.query(
      `INSERT INTO articles (id, user_id, topic, title, content, summary, word_count, model, provider, workflow_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        articleId,
        session.sub,
        parsed.data.topic,
        `Generating: ${parsed.data.topic}`.slice(0, 200),
        "",
        "",
        0,
        model,
        "pending",
        "processing",
      ]
    );

    try {
      const generated = await generateArticleContent({
        articleId,
        userId: session.sub,
        topic: parsed.data.topic,
        model,
        tone,
        targetWordCount,
        temperature,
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
          articleId,
          session.sub,
        ]
      );

      return NextResponse.json(
        { article: mapArticleRow(updated.rows[0]) },
        { status: 201 }
      );
    } catch (genErr) {
      const publicMsg =
        genErr instanceof Error &&
        (genErr.message.includes("not configured") ||
          genErr.message.includes("OpenAI API") ||
          genErr.message.includes("Groq API"))
          ? genErr.message
          : "Article generation workflow failed. Please try again.";

      await db.query(
        `UPDATE articles
         SET workflow_status = 'failed',
             error_message = $1,
             updated_at = NOW()
         WHERE id = $2 AND user_id = $3`,
        [publicMsg, articleId, session.sub]
      );

      return NextResponse.json(
        { error: publicMsg, articleId },
        { status: 502 }
      );
    }
  } catch (err) {
    return safeErrorResponse(err, "Unable to generate article.");
  }
}
