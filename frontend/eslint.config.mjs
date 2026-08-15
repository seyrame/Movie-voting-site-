import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // The React Compiler rule family (react-hooks v6+). This project does not
      // run the React Compiler, so these compiler-oriented rules flag
      // legitimate patterns that are safe without compilation — react-hook-form
      // interop (incompatible-library can never accept it), Date.now() for
      // time-window checks (purity), and resetting local state when a prop
      // changes (set-state-in-effect). Keep the classic react-hooks rules
      // (rules-of-hooks, exhaustive-deps) which remain enforced above.
      "react-hooks/purity": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/incompatible-library": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "dist/**",
    "coverage/**",
    "next-env.d.ts",
  ]),
]);
