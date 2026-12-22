import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "node_modules/",
      "dist/",
      "native-bundles/",
      "server-bundle/",
      "release/",
      "data/",
      "resources/",
      "public/",
      ".runtime/",
      ".venv/",
      ".expo/",
      "playwright-report/",
      "test-results/",
      "coverage/",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}", "App.tsx", "index.ts"],
    plugins: { "react-hooks": reactHooks },
    languageOptions: {
      globals: { ...globals.browser, ...globals.es2022 },
    },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
    },
  },
  {
    files: [
      "scripts/**/*.mjs",
      "desktop/**/*.mjs",
      "tests/**/*.mjs",
      "*.config.mjs",
      "packaging/**/*.mjs",
    ],
    languageOptions: {
      globals: { ...globals.node, ...globals.es2022 },
    },
  },
  {
    // Sandboxed Electron preloads and Expo config plugins must be CommonJS.
    files: ["**/*.cjs"],
    languageOptions: { globals: { ...globals.node } },
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  {
    files: ["desktop/connection.js"],
    languageOptions: { sourceType: "script", globals: { ...globals.browser } },
  },
  {
    // Playwright callbacks run inside the browser page.
    files: ["tests/e2e/**/*.mjs"],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
);
