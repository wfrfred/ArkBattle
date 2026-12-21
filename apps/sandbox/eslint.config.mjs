import { defineConfig } from "eslint/config";
import { typescriptRules } from "../../eslint.shared.mjs";

export default defineConfig(typescriptRules(import.meta.dirname));
