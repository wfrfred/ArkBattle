import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

const engineImport = {
    regex: "(?:^|/)@?arkbattle(?:/|$)|(?:^|/)\\.\\./(?:src|dist)(?:/|$)",
    message: "This UI layer must not depend on ArkBattle engine modules.",
};

export default defineConfig(
    {
        files: ["src/**/*.ts", "src/**/*.tsx"],
        extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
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
    },
    // Enforce parallel, independent core modules composed by sandbox/:
    //   scene      -> (nothing)
    //   stage      -> scene, three
    //   projection -> scene, @arkbattle/*
    //   runtime    -> @arkbattle/*
    //   index.ts   -> scene, stage, projection, runtime (public library entry, no sandbox/preact)
    {
        files: ["src/scene/**/*.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        engineImport,
                        { regex: "^three(?:/|$)", message: "scene/ must be renderer-agnostic." },
                        { regex: "^preact(?:/|$)", message: "scene/ must be UI-framework-agnostic." },
                        {
                            regex: "(?:^|/)(?:stage|projection|runtime|sandbox)(?:/|$)",
                            message: "scene/ has no dependencies on other web modules.",
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ["src/stage/**/*.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        engineImport,
                        { regex: "^preact(?:/|$)", message: "stage/ must remain UI-framework-agnostic." },
                        {
                            regex: "(?:^|/)(?:projection|runtime|sandbox)(?:/|$)",
                            message: "stage/ must only consume scene/ contracts and Three.js.",
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ["src/projection/**/*.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        { regex: "^three(?:/|$)", message: "projection/ must not depend on Three.js." },
                        { regex: "^preact(?:/|$)", message: "projection/ must not depend on Preact." },
                        {
                            regex: "(?:^|/)(?:stage|runtime|sandbox)(?:/|$)",
                            message: "projection/ is a pure read-only mapper from ArkBattle to scene/.",
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ["src/runtime/**/*.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        { regex: "^three(?:/|$)", message: "runtime/ must not depend on Three.js." },
                        { regex: "^preact(?:/|$)", message: "runtime/ must not depend on Preact." },
                        {
                            regex: "(?:^|/)(?:scene|stage|projection|sandbox)(?:/|$)",
                            message: "runtime/ only coordinates ArkBattle stepping and history.",
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ["src/index.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        engineImport,
                        { regex: "^preact(?:/|$)", message: "Public stage entry must not depend on Preact." },
                        {
                            regex: "(?:^|/)(?:projection|runtime|sandbox)(?:/|$)",
                            message: "Public stage entry must only expose scene and stage.",
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ["src/spine.ts", "src/spine/**/*.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        engineImport,
                        { regex: "^preact(?:/|$)", message: "Spine compatibility must remain UI-framework-agnostic." },
                        { regex: "(?:^|/)(?:projection|runtime|sandbox)(?:/|$)", message: "Spine consumes presentation contracts, not the simulation." },
                    ],
                },
            ],
        },
    },
    {
        files: ["src/integration.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        { regex: "^three(?:/|$)", message: "Integration entry must not depend on Three.js." },
                        { regex: "^preact(?:/|$)", message: "Integration entry must not depend on Preact." },
                        {
                            regex: "(?:^|/)(?:stage|sandbox)(?:/|$)",
                            message: "Integration entry must only expose projection and runtime.",
                        },
                    ],
                },
            ],
        },
    },
);
