import { NextRequest, NextResponse } from "next/server";
import { ArticleRow, mapArticleRow } from "@/lib/articles";
import { getOrCreatePublicSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  countWords,
  parseJsonWithSizeLimit,
  safeErrorResponse,
  updateArticleSchema,
  verifyCsrfAndOrigin,
} from "@/lib/security";

interface RouteContext {
  params: { id: string };
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await getOrCreatePublicSession(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const db = await getDb();
    const result = await db.query<ArticleRow>(
      "SELECT * FROM articles WHERE id = $1 AND user_id = $2",
      [context.params.id, session.sub]
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    return NextResponse.json({ article: mapArticleRow(result.rows[0]) });
  } catch (err) {
    return safeErrorResponse(err, "Unable to retrieve article.");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    if (!verifyCsrfAndOrigin(request)) {
      return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
    }

    const session = await getOrCreatePublicSession(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { data, error } = await parseJsonWithSizeLimit(request, 262144);
    if (error) return error;

    const parsed = updateArticleSchema.safeParse(data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid article update." },
        { status: 400 }
      );
    }

    if (!parsed.data.title && !parsed.data.content) {
      return NextResponse.json(
        { error: "Provide at least title or content to update." },
        { status: 400 }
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

    const nextTitle = parsed.data.title ?? existing.title;
    const nextContent = parsed.data.content ?? existing.content;
    const nextWordCount = countWords(nextContent);

    const updated = await db.query<ArticleRow>(
      `UPDATE articles
       SET title = $1, content = $2, word_count = $3, updated_at = NOW()
       WHERE id = $4 AND user_id = $5
       RETURNING *`,
      [nextTitle, nextContent, nextWordCount, context.params.id, session.sub]
    );

    return NextResponse.json({ article: mapArticleRow(updated.rows[0]) });
  } catch (err) {
    return safeErrorResponse(err, "Unable to update article.");
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    if (!verifyCsrfAndOrigin(request)) {
      return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
    }

    const session = await getOrCreatePublicSession(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const db = await getDb();
    const deleted = await db.query<{ id: string }>(
      "DELETE FROM articles WHERE id = $1 AND user_id = $2 RETURNING id",
      [context.params.id, session.sub]
    );

    if (deleted.rows.length === 0) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return safeErrorResponse(err, "Unable to delete article.");
  }
}
