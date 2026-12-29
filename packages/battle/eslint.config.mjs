import { pathToFileURL } from "node:url";
import { defineConfig } from "eslint/config";
import { domainRules } from "../../eslint.shared.mjs";

const commonRoot = new URL("./src/core/common/", import.meta.url).href;
const commonImports = {
    create(context) {
        const file = pathToFileURL(context.filename);

        function check(source) {
            const path =
                source.type === "TemplateLiteral" && !source.expressions.length
                    ? source.quasis[0].value.cooked
                    : source.value;
            if (
                typeof path !== "string" ||
                !/^\.\.?\//.test(path) ||
                !new URL(path, file).href.startsWith(commonRoot)
            ) {
                context.report({
                    node: source,
                    message: "Use a static relative path within src/core/common.",
                });
            }
        }

        return {
            "[source]": (node) => check(node.source),
            TSExternalModuleReference: (node) => check(node.expression),
        };
    },
};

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
        files: ["src/core/common/**/*.ts"],
        plugins: { local: { rules: { "common-imports": commonImports } } },
        rules: { "local/common-imports": "error" },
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
