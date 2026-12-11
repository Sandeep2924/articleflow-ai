export interface ArticleRow {
  id: string;
  user_id: string;
  topic: string;
  title: string;
  content: string;
  summary: string;
  word_count: number;
  model: string;
  provider: string;
  workflow_status: string;
  workflow_execution_id: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface ArticleDto {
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

export function mapArticleRow(row: ArticleRow): ArticleDto {
  return {
    id: row.id,
    userId: row.user_id,
    topic: row.topic,
    title: row.title,
    content: row.content,
    summary: row.summary,
    wordCount: Number(row.word_count),
    model: row.model,
    provider: row.provider,
    workflowStatus: row.workflow_status,
    workflowExecutionId: row.workflow_execution_id,
    errorMessage: row.error_message,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
