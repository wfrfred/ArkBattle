import path from "node:path";
import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { fxAssetsPlugin } from "./fx-assets-plugin.mjs";
import { sandboxDataPlugin } from "./sandbox-data-plugin.mjs";
import { spineAssetsPlugin } from "./spine-assets-plugin.mjs";

const repoRoot = path.resolve(import.meta.dirname, "../..");
const mediaRoot = path.join(repoRoot, "assets/media");

export default defineConfig({
    plugins: [
        preact(),
        sandboxDataPlugin(repoRoot),
        spineAssetsPlugin(mediaRoot),
        fxAssetsPlugin(mediaRoot),
    ],
    resolve: { dedupe: ["three", "arkbattle"] },
    server: {
        fs: {
            allow: [repoRoot],
            // Only the asset plugins may serve files from current or legacy media links.
            deny: [
                ".env",
                ".env.*",
                "*.{crt,pem}",
                "**/.git/**",
                "**/assets/media/**",
                "**/assets/spine/**",
            ],
        },
    },
});
