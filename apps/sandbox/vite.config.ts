import path from "node:path";
import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { sandboxDataPlugin } from "./sandbox-data-plugin.mjs";
import { spineAssetsPlugin } from "./spine-assets-plugin.mjs";

const repoRoot = path.resolve(import.meta.dirname, "../..");

export default defineConfig({
    plugins: [preact(), sandboxDataPlugin(repoRoot), spineAssetsPlugin(repoRoot)],
    resolve: { dedupe: ["three", "arkbattle"] },
    server: {
        fs: {
            allow: [repoRoot],
            // Keep Vite's standard denials and make the local links reachable only
            // through the Spine plugin's explicit manifest allowlist.
            deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/assets/spine/**"],
        },
    },
});
