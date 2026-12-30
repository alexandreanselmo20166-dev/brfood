import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["build/", ".react-router/", ".wrangler/", "worker-configuration.d.ts", ".claude/", "app/types/database.ts"] },
  js.configs.recommended,
  ...tseslint.configs.strict,
);
