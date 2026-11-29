import path from "node:path";
import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

const engineRoot = path.resolve(import.meta.dirname, "../src");

export default defineConfig({
    plugins: [preact()],
    resolve: {
        alias: {
            "@arkbattle": engineRoot,
        },
    },
    server: {
        fs: {
            allow: [path.resolve(import.meta.dirname, "..")],
        },
    },
});
