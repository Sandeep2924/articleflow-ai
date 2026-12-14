import { NextRequest, NextResponse } from "next/server";
import { ArticleRow, mapArticleRow } from "@/lib/articles";
import { getOrCreatePublicSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { safeErrorResponse, sanitizeText } from "@/lib/security";

export async function GET(request: NextRequest) {
  try {
    const session = await getOrCreatePublicSession(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const search = sanitizeText(
      request.nextUrl.searchParams.get("q") ?? ""
    ).toLowerCase();

    const db = await getDb();
    const result = search
      ? await db.query<ArticleRow>(
          `SELECT * FROM articles
           WHERE user_id = $1 AND (LOWER(topic) LIKE $2 OR LOWER(title) LIKE $2)
           ORDER BY created_at DESC`,
          [session.sub, `%${search}%`]
        )
      : await db.query<ArticleRow>(
          `SELECT * FROM articles
           WHERE user_id = $1
           ORDER BY created_at DESC`,
          [session.sub]
        );

    const articles = result.rows.map(mapArticleRow);
    const totalWords = articles.reduce((sum, a) => sum + a.wordCount, 0);
    const completedCount = articles.filter(
      (a) => a.workflowStatus === "completed"
    ).length;

    return NextResponse.json({
      articles,
      stats: {
        totalArticles: articles.length,
        completedArticles: completedCount,
        totalWords,
      },
    });
  } catch (err) {
    return safeErrorResponse(err, "Unable to load articles.");
  }
}
