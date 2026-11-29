import path from "node:path";
import { defineConfig } from "vite";

const engineRoot = path.resolve(import.meta.dirname, "../src");

export default defineConfig({
    resolve: {
        alias: {
            "@arkbattle": engineRoot,
        },
    },
    build: {
        outDir: "dist/lib",
        emptyOutDir: true,
        lib: {
            entry: path.resolve(import.meta.dirname, "src/index.ts"),
            formats: ["es"],
            fileName: () => "index.js",
        },
        rollupOptions: {
            external: ["three"],
        },
    },
});
