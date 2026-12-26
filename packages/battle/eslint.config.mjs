import { defineConfig } from "eslint/config";
import { domainRules } from "../../eslint.shared.mjs";

const contentDependency = {
    regex: "(?:^|/)content(?:/|$)",
    message: "Data must not depend on Content.",
};

export default defineConfig(
    domainRules(import.meta.dirname, "arkbattle-web", "arkbattle-stronghold", "arkbattle-sandbox"),
    {
        files: ["src/**/*.ts"],
        rules: {
            "@typescript-eslint/no-this-alias": ["error", { allowedNames: ["runtime"] }],
        },
    },
    {
        files: ["src/core/**/*.ts"],
        rules: {
            "@typescript-eslint/no-explicit-any": "off",
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        {
                            regex: "(?:^|/)(?:data|content)(?:/|$)",
                            message: "Core must not depend on Data or Content.",
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ["src/data/load.ts"],
        rules: {
            "no-restricted-imports": ["error", { patterns: [contentDependency] }],
        },
    },
    {
        files: ["src/data/**/*.ts"],
        ignores: ["src/data/load.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        contentDependency,
                        {
                            regex: "^(?:node:)?fs(?:/|$)",
                            message: "File system access belongs in data/load.ts.",
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ["src/content/common/**/*.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        {
                            regex: "(?:^|/)(?:operators|enemies|devices|terrain|level)(?:/|$)",
                            message:
                                "Shared Content must not depend on concrete Content or level assembly.",
                        },
                    ],
                },
            ],
        },
    },
);
