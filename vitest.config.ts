import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/mcp/**/*.test.ts", "test/unit/**/*.test.ts"],
    restoreMocks: true,
    clearMocks: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "json-summary"],
      include: ["src/mcp/**/*.ts", "src/lib/**/*.ts"],
      exclude: ["src/lib/clipboard.ts", "src/lib/utils.ts", "src/lib/tools.ts"],
      thresholds: { lines: 90, functions: 90, statements: 90, branches: 80 },
    },
  },
})
