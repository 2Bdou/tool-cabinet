import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated, vendored, and local verification artifacts (not source):
    "dist/**",
    "coverage/**",
    "pacts/**",
    "test-results/**",
    "playwright-report/**",
    ".scratch/**",
    ".resultverify/**",
    ".security/**",
    ".codeartsdoer/**",
    ".wrangler/**",
  ]),
]);

export default eslintConfig;
