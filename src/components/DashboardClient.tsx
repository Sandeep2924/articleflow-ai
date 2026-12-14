"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  FileText,
  History,
  Settings,
  LogOut,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  BarChart3,
  Loader2,
} from "lucide-react";
import {
  TopicGeneratorForm,
  type GeneratedArticleItem,
} from "./TopicGeneratorForm";
import { ArticleEditor } from "./ArticleEditor";

interface UserSettings {
  name: string;
  email: string;
  role: string;
  preferredModel: string;
  preferredTone: string;
  targetWordCount: number;
  temperature: number;
}

interface IntegrationStatus {
  n8nConfigured: boolean;
  groqConfigured: boolean;
  openAiConfigured: boolean;
  generationMode: string;
}

export function DashboardClient({
  initialUser,
  isPublicMode = false,
}: {
  initialUser: { name: string; email: string; role: string };
  isPublicMode?: boolean;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"studio" | "history" | "settings">(
    "studio"
  );
  const [articles, setArticles] = useState<GeneratedArticleItem[]>([]);
  const [selectedArticle, setSelectedArticle] =
    useState<GeneratedArticleItem | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingArticles, setLoadingArticles] = useState(true);
  const [settings, setSettings] = useState<UserSettings>({
    name: initialUser.name,
    email: initialUser.email,
    role: initialUser.role,
    preferredModel: "openai/gpt-oss-120b",
    preferredTone: "informative",
    targetWordCount: 500,
    temperature: 0.7,
  });
  const [integrations, setIntegrations] = useState<IntegrationStatus>({
    n8nConfigured: false,
    groqConfigured: false,
    openAiConfigured: false,
    generationMode: "auto",
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);

  const loadArticles = useCallback(async (query = "") => {
    setLoadingArticles(true);
    try {
      const url = query
        ? `/api/articles?q=${encodeURIComponent(query)}`
        : "/api/articles";
      const res = await fetch(url);
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = (await res.json()) as {
        articles?: GeneratedArticleItem[];
      };
      const list = data.articles ?? [];
      setArticles(list);
      setSelectedArticle((prev) => {
        if (!prev) return list[0] ?? null;
        return list.find((a) => a.id === prev.id) ?? list[0] ?? null;
      });
    } finally {
      setLoadingArticles(false);
    }
  }, [router]);

  const loadSettings = useCallback(async () => {
    const res = await fetch("/api/settings");
    if (res.ok) {
      const data = (await res.json()) as {
        settings?: UserSettings;
        integrations?: IntegrationStatus;
      };
      if (data.settings) setSettings(data.settings);
      if (data.integrations) setIntegrations(data.integrations);
    }
  }, []);

  useEffect(() => {
    loadArticles();
    loadSettings();
  }, [loadArticles, loadSettings]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSavedMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: settings.name,
          preferredModel: settings.preferredModel,
          preferredTone: settings.preferredTone,
          targetWordCount: settings.targetWordCount,
          temperature: settings.temperature,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { settings?: UserSettings };
        if (data.settings) setSettings(data.settings);
        setSettingsSavedMsg("Profile and AI settings saved.");
      }
    } finally {
      setSavingSettings(false);
    }
  }

  const totalArticles = articles.length;
  const completedArticles = articles.filter(
    (a) => a.workflowStatus === "completed"
  ).length;
  const totalWords = articles.reduce((sum, a) => sum + a.wordCount, 0);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="font-bold text-slate-900">ArticleFlow AI</span>
              <span className="hidden sm:inline-block ml-2 text-xs rounded-full bg-emerald-50 text-emerald-700 px-2.5 py-0.5 font-medium">
                {isPublicMode ? "Live for All" : "Dashboard"}
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("studio")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                activeTab === "studio"
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">Studio</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                activeTab === "history"
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <History className="h-4 w-4" />
              <span className="hidden sm:inline">History</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                activeTab === "settings"
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </nav>

          <div className="flex items-center gap-3">
            {isPublicMode ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                No Login Required
              </span>
            ) : (
              <>
                <div className="hidden md:block text-right">
                  <p className="text-xs font-semibold text-slate-900">
                    {settings.name}
                  </p>
                  <p className="text-[11px] text-slate-500">{settings.email}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Metrics Row */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Articles Generated</span>
              <FileText className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {totalArticles}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Words Produced</span>
              <BarChart3 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {totalWords.toLocaleString()}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Completed Workflows</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {completedArticles} / {totalArticles}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Active Model</span>
              <Sparkles className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-lg font-bold text-slate-900 truncate">
              {settings.preferredModel}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Groq: {integrations.groqConfigured ? "Connected" : "Standby"} •
              n8n: {integrations.n8nConfigured ? "Connected" : "Standby"}
            </p>
          </div>
        </section>

        {activeTab === "studio" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
              <TopicGeneratorForm
                defaultModel={settings.preferredModel}
                defaultTone={settings.preferredTone}
                onGenerated={(newArticle) => {
                  setArticles((prev) => [newArticle, ...prev]);
                  setSelectedArticle(newArticle);
                }}
              />

              <ArticleEditor
                article={selectedArticle}
                onUpdated={(updated) => {
                  setArticles((prev) =>
                    prev.map((a) => (a.id === updated.id ? updated : a))
                  );
                  setSelectedArticle(updated);
                }}
                onDeleted={(deletedId) => {
                  setArticles((prev) => {
                    const remaining = prev.filter((a) => a.id !== deletedId);
                    setSelectedArticle(remaining[0] ?? null);
                    return remaining;
                  });
                }}
              />
            </div>

            <aside className="lg:col-span-4">
              <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Recent Articles
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("history")}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-500"
                  >
                    View all
                  </button>
                </div>

                {loadingArticles ? (
                  <div className="flex items-center justify-center py-8 text-slate-400">
                    <Loader2 className="h-5 w-5 animate-spin" />
                  </div>
                ) : articles.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">
                    Your generated articles will appear here.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {articles.slice(0, 6).map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedArticle(item)}
                          className={`w-full text-left rounded-xl p-3 border transition ${
                            selectedArticle?.id === item.id
                              ? "border-indigo-300 bg-indigo-50/70"
                              : "border-slate-100 hover:bg-slate-50"
                          }`}
                        >
                          <p className="text-sm font-medium text-slate-900 line-clamp-1">
                            {item.title}
                          </p>
                          <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                            <span>{item.wordCount} words</span>
                            <span className="capitalize">
                              {item.workflowStatus}
                            </span>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          </div>
        )}

        {activeTab === "history" && (
          <section className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Article History
                </h2>
                <p className="text-sm text-slate-500">
                  Browse, search, and reopen any previously generated article.
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadArticles(searchQuery);
                }}
                className="flex items-center gap-2"
              >
                <div className="relative">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search topic or title..."
                    className="rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
                >
                  Search
                </button>
              </form>
            </div>

            {articles.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No articles found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-3 pr-4">Title</th>
                      <th className="py-3 pr-4">Topic</th>
                      <th className="py-3 pr-4">Words</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 pr-4">Provider</th>
                      <th className="py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {articles.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-4 font-medium text-slate-900 max-w-xs truncate">
                          {item.title}
                        </td>
                        <td className="py-3 pr-4 text-slate-600 max-w-xs truncate">
                          {item.topic}
                        </td>
                        <td className="py-3 pr-4 text-slate-600">
                          {item.wordCount}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                            {item.workflowStatus === "completed" ? (
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            ) : item.workflowStatus === "failed" ? (
                              <AlertTriangle className="h-3 w-3 text-red-600" />
                            ) : (
                              <Clock className="h-3 w-3 text-amber-600" />
                            )}
                            {item.workflowStatus}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-slate-600">
                          {item.provider}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedArticle(item);
                              setActiveTab("studio");
                            }}
                            className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
                          >
                            Open in Editor
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {activeTab === "settings" && (
          <section className="max-w-2xl rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Profile &amp; AI Generation Settings
              </h2>
              <p className="text-sm text-slate-500">
                Configure your default Groq AI model, writing tone, and target
                word count.
              </p>
            </div>

            {settingsSavedMsg && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700">
                {settingsSavedMsg}
              </div>
            )}

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={settings.name}
                  onChange={(e) =>
                    setSettings({ ...settings, name: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Default AI Model (Groq)
                  </label>
                  <select
                    value={settings.preferredModel}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        preferredModel: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Default Tone
                  </label>
                  <select
                    value={settings.preferredTone}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        preferredTone: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="informative">Informative</option>
                    <option value="professional">Professional</option>
                    <option value="conversational">Conversational</option>
                    <option value="technical">Technical</option>
                    <option value="persuasive">Persuasive</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Target Word Count (350–700)
                  </label>
                  <input
                    type="number"
                    min={350}
                    max={700}
                    value={settings.targetWordCount}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        targetWordCount: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Temperature (0.0–1.2)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1.2}
                    step={0.1}
                    value={settings.temperature}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        temperature: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {savingSettings ? "Saving..." : "Save Settings"}
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
