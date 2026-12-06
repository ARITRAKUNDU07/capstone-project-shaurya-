import { AsyncLocalStorage } from "node:async_hooks";
import { beforeEach, vi } from "vitest";
import "dotenv/config";

// Point Vitest at the isolated test database (falls back to swapping DB name to ecommerce_test).
const devUrl = process.env.DATABASE_URL ?? "postgresql://ecom:ecom_dev_pw@127.0.0.1:5433/ecommerce?schema=public";
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? devUrl.replace(/\/ecommerce(\?|$)/, "/ecommerce_test$1");
process.env.JWT_SECRET =
  process.env.JWT_SECRET ?? "vitest-secret-key-at-least-32-characters-long-123456";

export const testCookieStorage = new AsyncLocalStorage<Map<string, string>>();

vi.mock("next/headers", () => ({
  cookies: async () => {
    const jar = testCookieStorage.getStore() ?? new Map<string, string>();
    return {
      get: (name: string) => {
        const value = jar.get(name);
        return value !== undefined ? { name, value } : undefined;
      },
      has: (name: string) => jar.has(name),
      getAll: () => Array.from(jar.entries()).map(([name, value]) => ({ name, value })),
    };
  },
}));

beforeEach(async () => {
  const { resetRateLimits } = await import("@/lib/rate-limit");
  resetRateLimits();
});
