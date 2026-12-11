// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as generatePost } from "@/app/api/articles/generate/route";
import { GET as listArticlesGet } from "@/app/api/articles/route";
import {
  GET as getArticleById,
  PATCH as patchArticleById,
  DELETE as deleteArticleById,
} from "@/app/api/articles/[id]/route";
import { POST as regeneratePost } from "@/app/api/articles/[id]/regenerate/route";
import { POST as n8nWebhookPost } from "@/app/api/webhooks/n8n/route";
import { resetDbForTests } from "@/lib/db";
import { resetRateLimitsForTests, signWebhookPayload } from "@/lib/security";

async function registerUser(email: string, name: string) {
  const req = new NextRequest("http://localhost:3000/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password: "Password123" }),
  });
  const res = await registerPost(req);
  const cookie = res.headers.get("set-cookie")?.split(";")[0] ?? "";
  const data = (await res.json()) as { user: { id: string } };
  return { cookie, userId: data.user.id };
}

describe("Articles & n8n Webhook API", () => {
  beforeEach(async () => {
    await resetDbForTests();
    resetRateLimitsForTests();
  });

  it("generates ~500-word article, enforces ownership, regenerates, and verifies n8n webhook", async () => {
    const userA = await registerUser("usera@example.com", "User A");
    const userB = await registerUser("userb@example.com", "User B");

    // 1. Unauthenticated generation is rejected
    const unauthGen = await generatePost(
      new NextRequest("http://localhost:3000/api/articles/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: "AI Workflow Automation" }),
      })
    );
    expect(unauthGen.status).toBe(401);

    // 2. Invalid topic is rejected
    const badTopic = await generatePost(
      new NextRequest("http://localhost:3000/api/articles/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: userA.cookie,
        },
        body: JSON.stringify({ topic: "Hi" }),
      })
    );
    expect(badTopic.status).toBe(400);

    // 3. Valid topic generates an article (~500 words)
    const genRes = await generatePost(
      new NextRequest("http://localhost:3000/api/articles/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: userA.cookie,
        },
        body: JSON.stringify({
          topic: "Modern Serverless API Security",
          model: "gpt-4o-mini",
          tone: "informative",
        }),
      })
    );
    expect(genRes.status).toBe(201);
    const genData = (await genRes.json()) as {
      article: { id: string; wordCount: number; workflowStatus: string };
    };
    expect(genData.article.workflowStatus).toBe("completed");
    expect(genData.article.wordCount).toBeGreaterThanOrEqual(400);
    expect(genData.article.wordCount).toBeLessThanOrEqual(650);

    const articleId = genData.article.id;

    // 4. User A sees the article in history
    const listRes = await listArticlesGet(
      new NextRequest("http://localhost:3000/api/articles", {
        method: "GET",
        headers: { Cookie: userA.cookie },
      })
    );
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as {
      articles: Array<{ id: string }>;
    };
    expect(listData.articles.some((a) => a.id === articleId)).toBe(true);

    // 5. User B CANNOT read, update, or delete User A's article
    const bGet = await getArticleById(
      new NextRequest(`http://localhost:3000/api/articles/${articleId}`, {
        method: "GET",
        headers: { Cookie: userB.cookie },
      }),
      { params: { id: articleId } }
    );
    expect(bGet.status).toBe(404);

    const bPatch = await patchArticleById(
      new NextRequest(`http://localhost:3000/api/articles/${articleId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: userB.cookie,
        },
        body: JSON.stringify({ title: "Hacked Title" }),
      }),
      { params: { id: articleId } }
    );
    expect(bPatch.status).toBe(404);

    const bDelete = await deleteArticleById(
      new NextRequest(`http://localhost:3000/api/articles/${articleId}`, {
        method: "DELETE",
        headers: { Cookie: userB.cookie },
      }),
      { params: { id: articleId } }
    );
    expect(bDelete.status).toBe(404);

    // 6. Regenerate works for User A
    const regenRes = await regeneratePost(
      new NextRequest(
        `http://localhost:3000/api/articles/${articleId}/regenerate`,
        {
          method: "POST",
          headers: { Cookie: userA.cookie },
        }
      ),
      { params: { id: articleId } }
    );
    expect(regenRes.status).toBe(200);

    // 7. n8n Webhook rejects invalid secret and accepts valid signed callback
    const webhookPayload = JSON.stringify({
      articleId,
      userId: userA.userId,
      title: "Updated via n8n Workflow",
      content: "Word ".repeat(120).trim(),
      summary: "Updated summary",
      status: "completed",
      workflowExecutionId: "exec_999",
    });

    const badWebhook = await n8nWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/n8n", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-n8n-webhook-secret": "wrong-secret",
        },
        body: webhookPayload,
      })
    );
    expect(badWebhook.status).toBe(401);

    const ts = String(Date.now());
    const sig = signWebhookPayload(
      webhookPayload,
      process.env.N8N_WEBHOOK_SECRET!,
      ts
    );

    const goodWebhook = await n8nWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/n8n", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-n8n-webhook-secret": process.env.N8N_WEBHOOK_SECRET!,
          "x-articleflow-timestamp": ts,
          "x-articleflow-signature": sig,
        },
        body: webhookPayload,
      })
    );
    expect(goodWebhook.status).toBe(200);
  });
});
