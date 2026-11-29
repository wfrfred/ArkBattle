import path from "node:path";
import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { sandboxDataPlugin } from "./sandbox-data-plugin.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..");

export default defineConfig({
    plugins: [preact(), sandboxDataPlugin(repoRoot)],
    server: {
        fs: {
            allow: [repoRoot],
        },
    },
});
