import { Pool, QueryResult, QueryResultRow } from "pg";
import { getEnvConfig } from "./env";

export interface DbClient {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  preferred_model TEXT NOT NULL DEFAULT 'openai/gpt-oss-120b',
  preferred_tone TEXT NOT NULL DEFAULT 'informative',
  target_word_count INTEGER NOT NULL DEFAULT 500,
  temperature REAL NOT NULL DEFAULT 0.7,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  word_count INTEGER NOT NULL DEFAULT 0,
  model TEXT NOT NULL DEFAULT 'gpt-4o-mini',
  provider TEXT NOT NULL DEFAULT 'openai',
  workflow_status TEXT NOT NULL DEFAULT 'completed',
  workflow_execution_id TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_articles_user_id_created_at ON articles (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
`;

const globalForDb = globalThis as unknown as {
  __articleflowDb?: DbClient;
  __articleflowSchemaReady?: Promise<void>;
};

async function createDbClient(): Promise<DbClient> {
  const { databaseUrl, nodeEnv } = getEnvConfig();
  const useMemory =
    databaseUrl === "memory://" ||
    (nodeEnv === "test" && !databaseUrl.startsWith("postgres"));

  if (useMemory) {
    const { newDb } = await import("pg-mem");
    const mem = newDb({ autoCreateForeignKeyIndices: true });
    const adapter = mem.adapters.createPg();
    const MemPool = adapter.Pool;
    const pool = new MemPool();
    return {
      query: <T extends QueryResultRow = QueryResultRow>(
        text: string,
        params?: unknown[]
      ) => pool.query(text, params) as Promise<QueryResult<T>>,
    };
  }

  const isLocal =
    databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });

  return {
    query: <T extends QueryResultRow = QueryResultRow>(
      text: string,
      params?: unknown[]
    ) => pool.query<T>(text, params),
  };
}

export async function getDb(): Promise<DbClient> {
  if (!globalForDb.__articleflowDb) {
    globalForDb.__articleflowDb = await createDbClient();
  }
  if (!globalForDb.__articleflowSchemaReady) {
    globalForDb.__articleflowSchemaReady = globalForDb.__articleflowDb
      .query(SCHEMA_SQL)
      .then(() => undefined);
  }
  await globalForDb.__articleflowSchemaReady;
  return globalForDb.__articleflowDb;
}

export async function resetDbForTests(): Promise<void> {
  globalForDb.__articleflowDb = undefined;
  globalForDb.__articleflowSchemaReady = undefined;
  await getDb();
}
