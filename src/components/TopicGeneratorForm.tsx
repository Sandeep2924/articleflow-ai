"use client";

import React, { useState } from "react";
import { Sparkles, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";

interface TopicGeneratorFormProps {
  defaultModel: string;
  defaultTone: string;
  onGenerated: (article: GeneratedArticleItem) => void;
}

export interface GeneratedArticleItem {
  id: string;
  userId: string;
  topic: string;
  title: string;
  content: string;
  summary: string;
  wordCount: number;
  model: string;
  provider: string;
  workflowStatus: string;
  workflowExecutionId: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export function TopicGeneratorForm({
  defaultModel,
  defaultTone,
  onGenerated,
}: TopicGeneratorFormProps) {
  const [topic, setTopic] = useState("");
  const [model, setModel] = useState(
    defaultModel && defaultModel !== "gpt-4o-mini"
      ? defaultModel
      : "openai/gpt-oss-120b"
  );
  const [tone, setTone] = useState(defaultTone || "informative");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = topic.trim();
    if (trimmed.length < 3) {
      setError("Please enter a topic of at least 3 characters.");
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/articles/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: trimmed,
          model,
          tone,
          targetWordCount: 500,
        }),
      });

      const data = (await res.json()) as {
        article?: GeneratedArticleItem;
        error?: string;
      };

      if (!res.ok || !data.article) {
        setError(data.error ?? "Failed to generate article.");
        return;
      }

      onGenerated(data.article);
      setSuccessMsg(
        `Generated "${data.article.title}" (${data.article.wordCount} words via ${data.article.provider}).`
      );
      setTopic("");
    } catch {
      setError("Network error while triggering article workflow.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Generate New 500-Word Article
          </h2>
          <p className="text-sm text-slate-500">
            Submit any topic to trigger the authenticated Groq AI &amp; n8n
            workflow.
          </p>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          <Sparkles className="h-3.5 w-3.5" />
          ~500 Words Target
        </span>
      </div>

      <form onSubmit={handleGenerate} className="space-y-4">
        <div>
          <label
            htmlFor="topic-input"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Article Topic
          </label>
          <input
            id="topic-input"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., How Zero-Trust Architecture Protects Modern Cloud APIs"
            maxLength={250}
            disabled={loading}
            className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-50"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="model-select"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              AI Model (Groq)
            </label>
            <select
              id="model-select"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              disabled={loading}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="openai/gpt-oss-120b">
                openai/gpt-oss-120b (Groq)
              </option>
              <option value="openai/gpt-oss-20b">
                openai/gpt-oss-20b (Groq)
              </option>
              <option value="qwen/qwen3.8-27b">
                qwen/qwen3.8-27b (Groq)
              </option>
              <option value="gpt-4o-mini">gpt-4o-mini</option>
              <option value="gpt-4o">gpt-4o</option>
              <option value="gpt-4-turbo">gpt-4-turbo</option>
              <option value="gpt-3.5-turbo">gpt-3.5-turbo</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="tone-select"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Writing Tone
            </label>
            <select
              id="tone-select"
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              disabled={loading}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="informative">Informative</option>
              <option value="professional">Professional</option>
              <option value="conversational">Conversational</option>
              <option value="technical">Technical</option>
              <option value="persuasive">Persuasive</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Article
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
    </div>
  );
}
