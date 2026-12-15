import { defineConfig } from "eslint/config";
import { browserRules } from "../../eslint.browser.mjs";

export default defineConfig(browserRules(import.meta.dirname));
