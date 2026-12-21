import js from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";
import { defineConfig } from "eslint/config";
import eslintConfigPrettier from "eslint-config-prettier/flat";
import tseslint from "typescript-eslint";
import { workspaceImports } from "../../eslint.shared.mjs";

const declarations = [
    "function",
    "function-overload",
    "class",
    "interface",
    "type",
    "enum",
    "export",
];
const exportedOverload = {
    selector: "ExportNamedDeclaration[declaration.type='TSDeclareFunction']",
};
const exportedFunction = {
    selector: "ExportNamedDeclaration[declaration.type='FunctionDeclaration']",
};
const contentDependency = {
    regex: "(?:^|/)content(?:/|$)",
    message: "Data must not depend on Content.",
};

export default defineConfig({
    files: ["src/**/*.ts"],
    extends: [
        js.configs.recommended,
        tseslint.configs.strictTypeChecked,
        tseslint.configs.stylisticTypeChecked,
        eslintConfigPrettier,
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
    ],
    languageOptions: {
        parserOptions: {
            projectService: true,
            tsconfigRootDir: import.meta.dirname,
        },
    },
    plugins: { "@stylistic": stylistic },
    rules: {
        curly: ["error", "all"],
        "no-duplicate-imports": "error",
        "no-restricted-syntax": workspaceImports(
            "arkbattle-web",
            "arkbattle-stronghold",
            "arkbattle-sandbox",
        ),
        "no-nested-ternary": "error",
        "@typescript-eslint/switch-exhaustiveness-check": "error",
        "@typescript-eslint/no-non-null-assertion": "off",
        "@typescript-eslint/no-empty-object-type": ["error", { allowInterfaces: "always" }],
        "@typescript-eslint/no-unnecessary-condition": [
            "error",
            { allowConstantLoopConditions: "only-allowed-literals" },
        ],
        "@typescript-eslint/restrict-template-expressions": [
            "error",
            {
                allowAny: false,
                allowBoolean: true,
                allowNever: false,
                allowNullish: false,
                allowNumber: true,
                allowRegExp: false,
            },
        ],
        "@typescript-eslint/unified-signatures": [
            "error",
            { ignoreDifferentlyNamedParameters: true },
        ],
        "@stylistic/padding-line-between-statements": [
            "error",
            { blankLine: "always", prev: "*", next: "return" },
            { blankLine: "always", prev: declarations, next: "*" },
            { blankLine: "always", prev: "*", next: declarations },
            { blankLine: "always", prev: "*", next: "block-like" },
            { blankLine: "always", prev: "block-like", next: "*" },
            { blankLine: "any", prev: "block-like", next: "block-like" },
            { blankLine: "any", prev: ["const", "let"], next: "if" },
            {
                blankLine: "never",
                prev: ["function-overload", exportedOverload],
                next: ["function-overload", "function", exportedOverload, exportedFunction],
            },
            {
                blankLine: "always",
                prev: { selector: "SwitchCase[consequent.length>0]" },
                next: ["case", "default"],
            },
            {
                blankLine: "never",
                prev: { selector: "SwitchCase[consequent.length=0]" },
                next: ["case", "default"],
            },
        ],
        "@stylistic/lines-between-class-members": [
            "error",
            "always",
            { exceptAfterSingleLine: true },
        ],
        "@typescript-eslint/no-this-alias": ["error", { allowedNames: ["runtime"] }],
    },
});
