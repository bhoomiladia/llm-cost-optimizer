import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const engineImportMessage =
  "lib/engine must stay pure: import only from lib/engine, lib/catalog or lib/schemas.";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // An allowlist, so any new package is blocked here by default.
    files: ["lib/engine/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!\\./(?!.*\\.\\.)|@/lib/(engine|catalog|schemas)(/(?!.*\\.\\.)|$))",
              message: engineImportMessage,
            },
          ],
        },
      ],
      // no-restricted-imports does not check dynamic import().
      "no-restricted-syntax": [
        "error",
        { selector: "ImportExpression", message: engineImportMessage },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
