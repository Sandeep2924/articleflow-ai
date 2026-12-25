import Link from "next/link";
import {
  Sparkles,
  Workflow,
  ShieldCheck,
  FileText,
  ArrowRight,
  Zap,
  Download,
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur sticky top-0 z-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">
              ArticleFlow AI
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-slate-300 hover:text-white px-3 py-1.5"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 transition"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main>
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-20 pb-16 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-300 mb-6">
            <Workflow className="h-3.5 w-3.5" />
            Powered by Groq AI, OpenAI &amp; n8n.io Workflows
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-tight">
            Automated 500-Word Articles from Any Topic, Secured End-to-End.
          </h1>

          <p className="mt-6 text-lg text-slate-400 max-w-2xl mx-auto">
            Submit a topic and let ArticleFlow AI trigger an authenticated n8n
            automation pipeline, generate publication-ready ~500-word articles
            with OpenAI, and manage your editorial history in one modern SaaS
            dashboard.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 transition"
            >
              Start Generating Free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-6 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition"
            >
              Open Dashboard
            </Link>
          </div>
        </section>

        {/* Features Grid */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16 border-t border-slate-800/80">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <div className="h-10 w-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center mb-4">
                <Zap className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold text-white">
                Groq AI &amp; n8n Automation
              </h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                High-speed Groq AI inference and signed n8n.io webhooks
                validate parameters, generate 500-word articles, and persist
                every article to PostgreSQL.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mb-4">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold text-white">
                Production-Grade Security
              </h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                HttpOnly JWT sessions, bcrypt password hashing, HMAC-signed
                webhooks, rate limiting, Zod sanitization, CORS/CSRF checks, and
                zero client-side secret exposure.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <div className="h-10 w-10 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center mb-4">
                <Download className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold text-white">
                Editor &amp; Instant Export
              </h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                Review and edit generated articles with live word counts, copy
                in one click, export as TXT or PDF, or regenerate with a single
                click.
              </p>
            </div>
          </div>
        </section>

        {/* Workflow Steps */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-20">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-8">
            <div className="flex items-center gap-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-3">
              <FileText className="h-4 w-4" />
              Automated Pipeline
            </div>
            <h2 className="text-2xl font-bold text-white mb-6">
              Topic-to-Article Workflow in 9 Verified Steps
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm text-slate-300">
              <div className="rounded-xl bg-slate-950/70 p-4 border border-slate-800">
                <span className="text-indigo-400 font-bold">1–3.</span>{" "}
                Authenticated Webhook receives topic, validates payload, and
                enforces rate limits &amp; HMAC signature.
              </div>
              <div className="rounded-xl bg-slate-950/70 p-4 border border-slate-800">
                <span className="text-indigo-400 font-bold">4–6.</span>{" "}
                OpenAI GPT generates an informative ~500-word article and
                validates output structure &amp; length.
              </div>
              <div className="rounded-xl bg-slate-950/70 p-4 border border-slate-800">
                <span className="text-indigo-400 font-bold">7–9.</span>{" "}
                Response returns to backend, saves to PostgreSQL, and renders in
                your responsive dashboard editor.
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
