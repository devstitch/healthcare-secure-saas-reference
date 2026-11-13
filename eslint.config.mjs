import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";
import security from "eslint-plugin-security";
import tseslint from "@typescript-eslint/eslint-plugin";
import tsparser from "@typescript-eslint/parser";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

/** @type {import("eslint").Linter.Config[]} */
const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "coverage/**",
      "dist/**",
      "playwright-report/**",
      "test-results/**",
      "next-env.d.ts",
    ],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript", "prettier"),
  {
    files: ["**/*.{ts,tsx,js,jsx,mjs,cjs}"],
    plugins: {
      security,
      "@typescript-eslint": tseslint,
    },
    languageOptions: {
      parser: tsparser,
    },
    rules: {
      ...security.configs.recommended.rules,
    },
  },
  {
    // R9: process.env only in the env module (and config/test tooling).
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/server/config/env.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message: "Read configuration only via src/server/config/env.ts (R9).",
        },
      ],
    },
  },
  {
    // Client / UI code must never import server modules.
    files: ["src/components/**/*.{ts,tsx}", "src/client/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/server", "@/server/*", "@/server/**"],
              message: "Client/UI code must not import from src/server (R13).",
            },
          ],
        },
      ],
    },
  },
  {
    // Pages/layouts must not import Prisma or repos; Route Handlers under api/ are exempt.
    files: ["src/app/**/*.{ts,tsx}"],
    ignores: ["src/app/api/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@prisma/client",
              message: "Pages must not import Prisma; use src/server/queries (R14).",
            },
          ],
          patterns: [
            {
              group: ["@/server/repos", "@/server/repos/*", "@/server/repos/**"],
              message: "Pages must not import repos; use src/server/queries (R14).",
            },
          ],
        },
      ],
    },
  },
  {
    // J6 / R8: no console.* in server code; never pass body/req/password/token into logger calls.
    files: ["src/server/**/*.{ts,tsx}"],
    rules: {
      "no-console": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.property.name=/^(info|warn|error|debug|fatal|trace|child)$/] Identifier[name=/^(body|req|password|token)$/]",
          message:
            "Do not pass identifiers named body, req, password, or token into logger calls (R8).",
        },
      ],
    },
  },
];

export default config;
