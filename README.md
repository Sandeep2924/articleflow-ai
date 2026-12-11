# ArticleFlow AI – Automated Article Generation Platform

ArticleFlow AI is a production-ready, full-stack SaaS platform that generates informative, original ~500-word articles from any user-submitted topic using **Next.js 14 (TypeScript + Tailwind CSS)**, **PostgreSQL**, **n8n.io** webhook automation, and **OpenAI GPT** models.

## Key Features

- **User Authentication & RBAC**: Registration, login, logout, bcrypt password hashing, `HttpOnly` JWT sessions, and protected `/dashboard` routes.
- **n8n + OpenAI Article Pipeline**: Authenticated, HMAC-signed webhook communication with n8n.io (`n8n/articleflow-workflow.json`) and server-side OpenAI GPT integration (`gpt-4o-mini`, `gpt-4o`, `gpt-4-turbo`, `gpt-3.5-turbo`).
- **Article Studio & Management**: Clean readable editor with live word count, save edits, copy to clipboard, download as **TXT** or **PDF**, one-click regenerate, and searchable article history.
- **SaaS Dashboard**: Total articles generated, total words produced, workflow completion status, recent articles, and user profile/AI parameter settings.
- **Security Hardening**: Server-side secret management, Zod input validation & sanitization, sliding-window rate limiting, CORS/Origin CSRF checks, secure HTTP headers, parameterized SQL queries, request payload size limits, and cross-user ownership enforcement.

## Project Structure

```text
articleflow-ai/
├── db/schema.sql                      # PostgreSQL schema
├── n8n/articleflow-workflow.json      # Importable n8n.io workflow
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/                  # register, login, logout, me
│   │   │   ├── articles/              # list, generate, [id], [id]/regenerate
│   │   │   ├── settings/              # profile & AI preferences
│   │   │   ├── webhooks/n8n/          # authenticated n8n callback
│   │   │   └── health/                # health check endpoint
│   │   ├── dashboard/                 # protected SaaS dashboard
│   │   ├── login/                     # login page
│   │   ├── register/                  # registration page
│   │   └── page.tsx                   # SaaS landing page
│   ├── components/                    # AuthForm, TopicGeneratorForm, ArticleEditor, DashboardClient
│   ├── lib/                           # db, auth, security, ai, articles, env
│   └── middleware.ts                  # route protection & CORS
├── tests/                             # Vitest unit, API, security & component tests
├── .env.example                       # environment variable template
├── render.yaml                        # Render deployment blueprint
└── vercel.json                        # Vercel deployment config
```

## Installation & Local Development

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your credentials:
   ```bash
   cp .env.example .env.local
   ```
   For zero-config local testing without an external database, set `DATABASE_URL=memory://` and `ALLOW_MOCK_AI=true`. For live AI generation, set `OPENAI_API_KEY` and/or `N8N_WEBHOOK_URL` + `N8N_WEBHOOK_SECRET`.

3. **Initialize PostgreSQL (when using external Postgres)**
   Run `db/schema.sql` against your PostgreSQL database, or let the app auto-initialize tables on startup.

4. **Start the development server**
   ```bash
   npm run dev
   ```

## n8n.io Workflow Setup

1. Open your **n8n Cloud** or **self-hosted n8n** instance.
2. Go to **Workflows → Import from File** and select `n8n/articleflow-workflow.json`.
3. Configure your **OpenAI API** credential on the `OpenAI GPT Generate Article` node.
4. Set `N8N_WEBHOOK_SECRET` in n8n environment variables to match your backend `.env.local`.
5. Activate the workflow and copy its Production Webhook URL into `N8N_WEBHOOK_URL`.

## API Documentation

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Create user account & set session cookie |
| `POST` | `/api/auth/login` | Public | Authenticate user & set session cookie |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/auth/me` | Session | Get current user profile |
| `GET` | `/api/articles` | Session | List user's articles (`?q=` search) |
| `POST` | `/api/articles/generate` | Session | Generate ~500-word article via n8n/OpenAI |
| `GET` | `/api/articles/:id` | Session | Get single article (owner only) |
| `PATCH` | `/api/articles/:id` | Session | Update title/content (owner only) |
| `DELETE` | `/api/articles/:id` | Session | Delete article (owner only) |
| `POST` | `/api/articles/:id/regenerate` | Session | Regenerate article for topic |
| `POST` | `/api/webhooks/n8n` | HMAC / Secret | Receive async n8n workflow callback |
| `GET/PATCH` | `/api/settings` | Session | View or update AI & profile settings |
| `GET` | `/api/health` | Public | Service & database health check |

## Testing

Run the full Vitest suite (security utilities, auth API, article generation & ownership API, n8n webhook verification, and React components):

```bash
npm test
```

## Deployment

- **Vercel**: Connect the `articleflow-ai` GitHub repository in Vercel, add all environment variables from `.env.example` (with production `DATABASE_URL`, `JWT_SECRET`, `OPENAI_API_KEY`, `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`), and deploy.
- **Render**: Use the included `render.yaml` blueprint to provision both the Node.js web service and managed PostgreSQL database.
- **n8n**: Deploy via n8n Cloud or Docker (`n8nio/n8n`) and import `n8n/articleflow-workflow.json`.
