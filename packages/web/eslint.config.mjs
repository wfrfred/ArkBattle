import { defineConfig } from "eslint/config";
import { typescriptRules } from "../../eslint.shared.mjs";

const engineImport = {
    regex: "(?:^|/)@?arkbattle(?:/|$)|(?:^|/)\\.\\./(?:src|dist)(?:/|$)",
    message: "This UI layer must not depend on ArkBattle engine modules.",
};

export default defineConfig(
    typescriptRules(import.meta.dirname, "arkbattle-stronghold", "arkbattle-sandbox"),
    {
        files: ["src/scene/**/*.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        engineImport,
                        { regex: "^three(?:/|$)", message: "scene/ must be renderer-agnostic." },
                        {
                            regex: "^preact(?:/|$)",
                            message: "scene/ must be UI-framework-agnostic.",
                        },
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
                        {
                            regex: "^preact(?:/|$)",
                            message: "stage/ must remain UI-framework-agnostic.",
                        },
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
                        {
                            regex: "^three(?:/|$)",
                            message: "projection/ must not depend on Three.js.",
                        },
                        {
                            regex: "^preact(?:/|$)",
                            message: "projection/ must not depend on Preact.",
                        },
                        {
                            regex: "(?:^|/)(?:stage|runtime|sandbox)(?:/|$)",
                            message:
                                "projection/ is a pure read-only mapper from ArkBattle to scene/.",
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
                        {
                            regex: "^three(?:/|$)",
                            message: "runtime/ must not depend on Three.js.",
                        },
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
                        {
                            regex: "^preact(?:/|$)",
                            message: "Public stage entry must not depend on Preact.",
                        },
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
        files: ["src/spine.ts", "src/spine/**/*.ts", "src/fx.ts", "src/fx/**/*.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        engineImport,
                        {
                            regex: "^preact(?:/|$)",
                            message: "Optional renderers must remain UI-framework-agnostic.",
                        },
                        {
                            regex: "(?:^|/)(?:projection|runtime|sandbox)(?:/|$)",
                            message: "Optional renderers consume presentation contracts.",
                        },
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
                        {
                            regex: "^three(?:/|$)",
                            message: "Integration entry must not depend on Three.js.",
                        },
                        {
                            regex: "^preact(?:/|$)",
                            message: "Integration entry must not depend on Preact.",
                        },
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
