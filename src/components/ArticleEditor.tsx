"use client";

import React, { useEffect, useState } from "react";
import {
  Copy,
  Check,
  Download,
  RefreshCw,
  Save,
  Trash2,
  FileText,
  Loader2,
} from "lucide-react";
import type { GeneratedArticleItem } from "./TopicGeneratorForm";

interface ArticleEditorProps {
  article: GeneratedArticleItem | null;
  onUpdated: (article: GeneratedArticleItem) => void;
  onDeleted: (id: string) => void;
}

export function ArticleEditor({
  article,
  onUpdated,
  onDeleted,
}: ArticleEditorProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (article) {
      setTitle(article.title);
      setContent(article.content);
      setStatusMessage(null);
      setErrorMessage(null);
    }
  }, [article]);

  if (!article) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center shadow-sm border border-slate-200">
        <FileText className="h-10 w-10 text-slate-300 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-slate-800">
          No article selected
        </h3>
        <p className="text-sm text-slate-500 mt-1">
          Generate a new article above or select one from your history to view,
          edit, copy, or export.
        </p>
      </div>
    );
  }

  const liveWordCount = content.trim()
    ? content.trim().split(/\s+/).filter(Boolean).length
    : 0;

  async function handleCopy() {
    const fullText = `${title}\n\n${content}`;
    await navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownloadTxt() {
    const blob = new Blob([`${title}\n\n${content}`], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50) || "article"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDownloadPdf() {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const margin = 48;
    const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    const titleLines = doc.splitTextToSize(title, maxWidth) as string[];
    doc.text(titleLines, margin, 60);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100);
    const metaY = 60 + titleLines.length * 20 + 6;
    doc.text(
      `Topic: ${article?.topic ?? ""} | Words: ${liveWordCount}`,
      margin,
      metaY
    );

    doc.setTextColor(20);
    doc.setFontSize(11);
    const bodyLines = doc.splitTextToSize(content, maxWidth) as string[];
    let y = metaY + 26;
    const pageHeight = doc.internal.pageSize.getHeight();
    for (const line of bodyLines) {
      if (y > pageHeight - 50) {
        doc.addPage();
        y = 50;
      }
      doc.text(line, margin, y);
      y += 16;
    }

    doc.save(
      `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50) || "article"}.pdf`
    );
  }

  async function handleSave() {
    if (!article) return;
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/articles/${article.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content }),
      });
      const data = (await res.json()) as {
        article?: GeneratedArticleItem;
        error?: string;
      };
      if (!res.ok || !data.article) {
        setErrorMessage(data.error ?? "Unable to save changes.");
        return;
      }
      onUpdated(data.article);
      setStatusMessage("Article changes saved.");
    } catch {
      setErrorMessage("Network error while saving article.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRegenerate() {
    if (!article) return;
    setRegenerating(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/articles/${article.id}/regenerate`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        article?: GeneratedArticleItem;
        error?: string;
      };
      if (!res.ok || !data.article) {
        setErrorMessage(data.error ?? "Unable to regenerate article.");
        return;
      }
      onUpdated(data.article);
      setStatusMessage("Article regenerated successfully.");
    } catch {
      setErrorMessage("Network error while regenerating.");
    } finally {
      setRegenerating(false);
    }
  }

  async function handleDelete() {
    if (!article) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/articles/${article.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        onDeleted(article.id);
      } else {
        setErrorMessage("Unable to delete article.");
      }
    } catch {
      setErrorMessage("Network error while deleting.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="rounded-full bg-emerald-50 text-emerald-700 font-medium px-2.5 py-0.5">
            {article.workflowStatus}
          </span>
          <span>•</span>
          <span>{liveWordCount} words</span>
          <span>•</span>
          <span>
            {article.provider} ({article.model})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            TXT
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            PDF
          </button>

          <button
            type="button"
            onClick={handleRegenerate}
            disabled={regenerating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
          >
            {regenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Regenerate
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save
          </button>

          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            aria-label="Delete article"
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
          {errorMessage}
        </div>
      )}

      <div>
        <label
          htmlFor="article-title-editor"
          className="block text-xs font-medium text-slate-500 mb-1"
        >
          Article Title
        </label>
        <input
          id="article-title-editor"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-lg font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="article-body-editor"
          className="block text-xs font-medium text-slate-500 mb-1"
        >
          Article Content
        </label>
        <textarea
          id="article-body-editor"
          rows={16}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full rounded-xl border border-slate-200 p-4 text-sm leading-7 text-slate-800 focus:border-indigo-500 focus:outline-none font-sans"
        />
      </div>
    </div>
  );
}
