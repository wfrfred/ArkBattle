import path from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
    build: {
        outDir: "dist/lib",
        emptyOutDir: true,
        lib: {
            entry: {
                index: path.resolve(import.meta.dirname, "src/index.ts"),
                integration: path.resolve(import.meta.dirname, "src/integration.ts"),
                spine: path.resolve(import.meta.dirname, "src/spine.ts"),
            },
            formats: ["es"],
            fileName: (_format, entryName) => `${entryName}.js`,
        },
        rollupOptions: {
            external: ["three", /^arkbattle(?:\/|$)/],
        },
    },
});
