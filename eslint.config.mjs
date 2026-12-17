import js from "@eslint/js";
import globals from "globals";
export default [
  { ignores: ["build/**", "public/**", "test-results/**", "playwright-report/**"] },
  js.configs.recommended,
  { files: ["src/**/*.js"], languageOptions: { globals: globals.browser } },
  {
    files: ["*.mjs", "tests/**/*.mjs", "server/**/*.js"],
    languageOptions: { globals: globals.node },
  },
  { files: ["tests/**/*.mjs"], languageOptions: { globals: globals.browser } },
];
