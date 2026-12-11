import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// Provide safe test-only environment variables
process.env.DATABASE_URL = "memory://";
process.env.JWT_SECRET = "test-only-jwt-secret-key-at-least-32-characters-long";
process.env.N8N_WEBHOOK_SECRET = "test-n8n-webhook-secret-12345";
process.env.ALLOW_MOCK_AI = "true";

// Mock next/navigation for client component tests
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
  }),
}));
