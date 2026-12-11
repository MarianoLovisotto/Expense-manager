import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["**/dist/**", "**/coverage/**"]),

  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      // Los parámetros y variables que empiezan con "_" se ignoran a propósito
      // (por ejemplo, el `_next` que Express exige en los error handlers).
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },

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
