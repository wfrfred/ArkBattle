import { defineConfig } from "eslint/config";
import { typescriptRules } from "../../eslint.shared.mjs";

export default defineConfig(
    typescriptRules(import.meta.dirname, "arkbattle-web", "arkbattle-sandbox"),
    {
        files: ["src/core/**/*.ts"],
        rules: {
            "@typescript-eslint/no-restricted-imports": [
                "error",
                {
                    patterns: [
                        {
                            regex: "^(?:arkbattle-stronghold(?:/|$)|(?:\\.\\./)+content/)",
                            message:
                                "Stronghold Core must not depend on its public entry or Content.",
                        },
                        {
                            regex: "^arkbattle/content/",
                            allowTypeImports: true,
                            message: "Adapt battle content outside Stronghold Core.",
                        },
                    ],
                },
            ],
        },
    },
);
