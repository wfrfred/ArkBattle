import js from "@eslint/js";
import tseslint from "typescript-eslint";

export function browserRules(tsconfigRootDir) {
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
