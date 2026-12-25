import { getEnvConfig } from "./env";
import {
  countWords,
  sanitizeArticleBody,
  sanitizeText,
  signWebhookPayload,
} from "./security";

export interface GenerateArticleInput {
  articleId: string;
  userId: string;
  topic: string;
  model: string;
  tone: string;
  targetWordCount: number;
  temperature: number;
}

export interface GeneratedArticleResult {
  title: string;
  content: string;
  summary: string;
  wordCount: number;
  provider: "n8n" | "openai" | "groq" | "mock";
  model: string;
  workflowExecutionId?: string;
}

function isConfiguredValue(val: string, placeholderSubstrings: string[]): boolean {
  if (!val || !val.trim()) return false;
  return !placeholderSubstrings.some((p) => val.includes(p));
}

const HUMAN_WRITING_RULES = `Follow natural human editorial style and strictly avoid common signs of AI writing (per Wikipedia WP:AISIGNS):
- Do not use promotional puffery or inflated significance (avoid words like "delve", "tapestry", "testament", "pivotal", "landscape", "vibrant", "underscore", "showcase", "game-changer", or "rich history").
- Do not tack vague -ing tail clauses onto sentences (avoid "highlighting its importance", "reflecting the continued relevance", or "emphasizing the role of").
- Do not rely on negative parallelisms ("not only... but also...", "it is not merely X, but rather Y") or repetitive rule-of-three adjective/example lists in every paragraph.
- Do not use em-dashes (\u2014) or rigid template headings like "Challenges and Future Prospects", "In conclusion", or "Looking ahead".
- Vary sentence length and paragraph rhythm naturally, use concrete plain language, and avoid vague attributions like "experts say" or "many believe".
- Never include chatbot filler, knowledge-cutoff notes, or markdown code fences.`;

function buildOpenAiMessages(input: GenerateArticleInput) {
  return [
    {
      role: "system",
      content: `You are an experienced human journalist and technical editor.
Write an informative, original, well-structured article of approximately ${input.targetWordCount} words (aim for 460-540 words) on the given topic.
Tone: ${input.tone}.
Include a clear title, a direct opening paragraph, grounded body sections, and a concise closing paragraph.
${HUMAN_WRITING_RULES}
Return ONLY valid JSON with keys: "title" (string), "summary" (1-2 sentence string), and "content" (string with paragraphs separated by double newlines).`,
    },
    {
      role: "user",
      content: `Topic: ${input.topic}`,
    },
  ];
}

function stripAiFormattingTells(text: string): string {
  return text.replace(/\s*\u2014\s*/g, ", ");
}

function validateGeneratedPayload(
  raw: { title?: unknown; content?: unknown; summary?: unknown },
  fallbackTopic: string
): { title: string; content: string; summary: string; wordCount: number } {
  const title =
    typeof raw.title === "string" && raw.title.trim().length >= 3
      ? stripAiFormattingTells(sanitizeText(raw.title)).slice(0, 200)
      : `Exploring ${fallbackTopic}`.slice(0, 200);

  const content =
    typeof raw.content === "string"
      ? stripAiFormattingTells(sanitizeArticleBody(raw.content))
      : "";

  if (content.length < 100) {
    throw new Error("Generated article content was unexpectedly short.");
  }

  const summary =
    typeof raw.summary === "string" && raw.summary.trim().length > 0
      ? stripAiFormattingTells(sanitizeText(raw.summary)).slice(0, 600)
      : content.slice(0, 220).trim() + "...";

  const wordCount = countWords(content);
  return { title, content, summary, wordCount };
}

async function callN8nWebhook(
  input: GenerateArticleInput
): Promise<GeneratedArticleResult> {
  const { n8nWebhookUrl, n8nWebhookSecret } = getEnvConfig();
  if (!n8nWebhookUrl) {
    throw new Error("N8N_WEBHOOK_URL is not configured.");
  }

  const payload = JSON.stringify({
    articleId: input.articleId,
    userId: input.userId,
    topic: input.topic,
    model: input.model,
    tone: input.tone,
    targetWordCount: input.targetWordCount,
    temperature: input.temperature,
    requestedAt: new Date().toISOString(),
  });

  const timestamp = String(Date.now());
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-articleflow-timestamp": timestamp,
  };

  if (n8nWebhookSecret) {
    headers["x-n8n-webhook-secret"] = n8nWebhookSecret;
    headers["x-articleflow-signature"] = signWebhookPayload(
      payload,
      n8nWebhookSecret,
      timestamp
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);

  try {
    const res = await fetch(n8nWebhookUrl, {
      method: "POST",
      headers,
      body: payload,
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`n8n workflow responded with status ${res.status}`);
    }

    const json = (await res.json()) as {
      title?: unknown;
      content?: unknown;
      summary?: unknown;
      executionId?: unknown;
      workflowExecutionId?: unknown;
      model?: unknown;
    };

    const validated = validateGeneratedPayload(json, input.topic);
    const execId =
      typeof json.workflowExecutionId === "string"
        ? json.workflowExecutionId
        : typeof json.executionId === "string"
        ? json.executionId
        : undefined;

    return {
      ...validated,
      provider: "n8n",
      model: typeof json.model === "string" ? json.model : input.model,
      workflowExecutionId: execId,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenAiCompatible(
  endpoint: string,
  apiKey: string,
  provider: "openai" | "groq",
  model: string,
  input: GenerateArticleInput
): Promise<GeneratedArticleResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  const label = provider === "groq" ? "Groq API" : "OpenAI API";

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: input.temperature,
        max_tokens: 1400,
        response_format: { type: "json_object" },
        messages: buildOpenAiMessages(input),
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      let detail = `${label} responded with status ${res.status}`;
      try {
        const errJson = (await res.json()) as {
          error?: { code?: string; type?: string };
        };
        if (
          res.status === 429 &&
          (errJson.error?.code === "credit_balance_exhausted" ||
            errJson.error?.type === "insufficient_quota")
        ) {
          detail = `${label} quota/credits exhausted (429). Please check billing or rate limits.`;
        } else if (res.status === 401) {
          detail = `${label} key is invalid or unauthorized (401).`;
        }
      } catch {
        // ignore JSON parse failure on error body
      }
      throw new Error(detail);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      model?: string;
    };

    const rawContent = data.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error(`${label} returned an empty response.`);
    }

    const parsed = JSON.parse(rawContent) as {
      title?: unknown;
      content?: unknown;
      summary?: unknown;
    };

    const validated = validateGeneratedPayload(parsed, input.topic);
    return {
      ...validated,
      provider,
      model: data.model ?? model,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenAiDirect(
  input: GenerateArticleInput
): Promise<GeneratedArticleResult> {
  const { openAiApiKey } = getEnvConfig();
  if (!openAiApiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }
  return callOpenAiCompatible(
    "https://api.openai.com/v1/chat/completions",
    openAiApiKey,
    "openai",
    input.model,
    input
  );
}

async function callGroqDirect(
  input: GenerateArticleInput
): Promise<GeneratedArticleResult> {
  const { groqApiKey, groqDefaultModel } = getEnvConfig();
  if (!groqApiKey) {
    throw new Error("GROQ_API_KEY is not configured.");
  }
  const groqModels = new Set([
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "qwen/qwen3.8-27b",
  ]);
  const model = groqModels.has(input.model) ? input.model : groqDefaultModel;
  return callOpenAiCompatible(
    "https://api.groq.com/openai/v1/chat/completions",
    groqApiKey,
    "groq",
    model,
    input
  );
}

function generateDeterministicArticle(
  input: GenerateArticleInput
): GeneratedArticleResult {
  const topic = input.topic;
  const paragraphs = [
    `${topic} has emerged as one of the most consequential subjects across modern technology, business strategy, and everyday decision-making. As organizations and individuals look for practical ways to adapt, understanding the foundational mechanics and long-term implications of ${topic} is no longer optional—it is essential for staying resilient and competitive.`,
    `At its core, ${topic} brings together structured methodology, reliable tooling, and measurable outcomes. Historically, teams approached related challenges through manual processes that were slow, fragmented, and prone to inconsistency. Modern approaches, by contrast, emphasize repeatable workflows, clear governance, and continuous feedback loops that turn raw ideas into dependable results.`,
    `One of the primary drivers behind the rapid adoption of ${topic} is efficiency without sacrificing quality. When teams design systems around clear standards, they reduce operational friction and free up human expertise for higher-order creative and strategic work. In practice, this means establishing transparent inputs, validating outputs at each stage, and ensuring that every stakeholder understands how decisions are made.`,
    `Security and reliability also play a decisive role in how ${topic} is implemented at scale. Responsible practitioners prioritize strict data validation, least-privilege access controls, and auditable execution paths. Rather than treating safeguards as an afterthought, leading teams embed verification directly into their automation pipelines so errors are caught early and sensitive credentials remain isolated from client-facing interfaces.`,
    `Looking at real-world applications, the impact of ${topic} spans multiple industries. Product teams use structured workflows to accelerate research and documentation, while operations leaders rely on automated pipelines to maintain consistency across distributed environments. Even smaller organizations can now leverage accessible cloud platforms and modular APIs to achieve capabilities that once required dedicated infrastructure teams.`,
    `Of course, adopting ${topic} effectively requires thoughtful planning. Organizations should begin with well-defined use cases, measure baseline performance, and iterate based on empirical results. Over-engineering early prototypes often introduces unnecessary complexity; instead, focusing on clean architecture, maintainable code, and observable metrics ensures that systems can evolve smoothly as requirements grow.`,
    `Equally important is the human and collaborative dimension of ${topic}. Clear documentation, shared conventions, and automated testing allow cross-functional teams to ship improvements confidently without introducing regressions. When engineers, product managers, and security reviewers operate from a single source of truth, the entire delivery lifecycle becomes faster, more predictable, and easier to audit over time.`,
    `From a cost and scalability perspective, ${topic} also encourages modular design. Rather than locking teams into monolithic pipelines, modern implementations decouple orchestration, persistence, and presentation layers so each component can scale independently based on real demand and service-level objectives.`,
    `Looking ahead, ${topic} will continue to mature alongside advances in automation, intelligent tooling, and developer ecosystems. Those who invest in strong fundamentals today—combining clear human oversight with dependable automated execution—will be best positioned to capture lasting value, deliver consistent quality, and adapt confidently to whatever comes next.`,
  ];

  const content = paragraphs.join("\n\n");
  const title = `Understanding ${topic}: Architecture, Impact, and Best Practices`;
  const summary = `An informative ~500-word overview exploring the core principles, security considerations, and practical applications of ${topic}.`;

  return {
    title,
    content,
    summary,
    wordCount: countWords(content),
    provider: "mock",
    model: input.model,
  };
}

export async function generateArticleContent(
  input: GenerateArticleInput
): Promise<GeneratedArticleResult> {
  const env = getEnvConfig();
  const hasN8n = isConfiguredValue(env.n8nWebhookUrl, [
    "your-n8n-instance",
    "example.com",
  ]);
  const hasOpenAi = isConfiguredValue(env.openAiApiKey, [
    "sk-your-openai-api-key",
  ]);
  const hasGroq = isConfiguredValue(env.groqApiKey, [
    "gsk_your-groq-api-key",
  ]);

  if (env.generationMode === "n8n") {
    return callN8nWebhook(input);
  }

  if (env.generationMode === "groq") {
    return callGroqDirect(input);
  }

  if (env.generationMode === "openai") {
    return callOpenAiDirect(input);
  }

  if (env.generationMode === "mock") {
    return generateDeterministicArticle(input);
  }

  // auto mode: prefer n8n -> groq -> openai -> mock (only if allowed or in test)
  if (hasN8n) {
    try {
      return await callN8nWebhook(input);
    } catch (err) {
      if (hasGroq) {
        return callGroqDirect(input);
      }
      if (hasOpenAi) {
        console.warn(
          "[ArticleFlow] n8n webhook unavailable, falling back to OpenAI:",
          err instanceof Error ? err.message : err
        );
        return callOpenAiDirect(input);
      }
      throw err;
    }
  }

  if (hasGroq) {
    return callGroqDirect(input);
  }

  if (hasOpenAi) {
    return callOpenAiDirect(input);
  }

  if (env.allowMockAi || env.nodeEnv === "test") {
    return generateDeterministicArticle(input);
  }

  throw new Error(
    "Article generation is not configured. Please set N8N_WEBHOOK_URL or OPENAI_API_KEY in your server environment."
  );
}
