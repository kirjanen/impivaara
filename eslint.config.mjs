import js from "@eslint/js";
import globals from "globals";
export default [
  { ignores: ["build/**", "public/**", "test-results/**", "playwright-report/**"] },
  js.configs.recommended,
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  {
    files: ["*.mjs", "tests/**/*.mjs", "server/**/*.js"],
    languageOptions: { globals: globals.node },
  },
  { files: ["tests/**/*.mjs"], languageOptions: { globals: globals.browser } },
];
