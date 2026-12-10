import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "**/dist/**",
    "**/coverage/**",
    // Código de la v1 (se conserva en el tag v1-vanilla)
    "data/**",
    "logic/**",
    "ui/**",
    "utils/**",
    "main.js",
  ]),

  js.configs.recommended,
  tseslint.configs.recommended,

  {
    files: ["apps/web/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["apps/api/**/*.ts", "*.js"],
    languageOptions: { globals: globals.node },
  },

  // Siempre al final: desactiva las reglas de formato que maneja Prettier.
  prettier,
]);
