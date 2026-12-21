import js from "@eslint/js";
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
