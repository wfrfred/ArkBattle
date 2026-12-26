import js from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";
import eslintConfigPrettier from "eslint-config-prettier/flat";
import tseslint from "typescript-eslint";

export function typescriptRules(tsconfigRootDir, ...restrictedPackages) {
    return {
        files: ["src/**/*.ts", "src/**/*.tsx"],
        extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir,
            },
        },
        rules: {
            curly: ["error", "all"],
            "no-duplicate-imports": "error",
            "no-restricted-syntax": workspaceImports(...restrictedPackages),
            "@typescript-eslint/switch-exhaustiveness-check": "error",
            "@typescript-eslint/no-non-null-assertion": "off",
            "@typescript-eslint/restrict-template-expressions": [
                "error",
                {
                    allowBoolean: true,
                    allowNumber: true,
                },
            ],
        },
    };
}

export function workspaceImports(...restrictedPackages) {
    return [
        "error",
        {
            selector: String.raw`[source.value=/^\.\.\/.*\/(?:src|dist)(?:\/|$)/]`,
            message: "Use the workspace package's public exports.",
        },
        ...restrictedPackages.map((name) => ({
            selector: String.raw`[source.value=/^${name}(?:\/|$)/]`,
            message: `This package must not depend on ${name}.`,
        })),
    ];
}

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

export function domainRules(tsconfigRootDir, ...restrictedPackages) {
    const base = typescriptRules(tsconfigRootDir, ...restrictedPackages);
    return {
        ...base,
        files: ["src/**/*.ts"],
        extends: [...base.extends, tseslint.configs.stylisticTypeChecked, eslintConfigPrettier],
        plugins: { "@stylistic": stylistic },
        rules: {
            ...base.rules,
            "no-nested-ternary": "error",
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
        },
    };
}
