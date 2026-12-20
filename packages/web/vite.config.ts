import path from "node:path";
import { defineConfig } from "vite";
import { aueSourceResolve } from "./aue-source.mjs";

export default defineConfig({
    resolve: aueSourceResolve(),
    build: {
        outDir: "dist/lib",
        emptyOutDir: true,
        lib: {
            entry: {
                index: path.resolve(import.meta.dirname, "src/index.ts"),
                integration: path.resolve(import.meta.dirname, "src/integration.ts"),
                spine: path.resolve(import.meta.dirname, "src/spine.ts"),
                fx: path.resolve(import.meta.dirname, "src/fx.ts"),
                "fx-bindings": path.resolve(import.meta.dirname, "src/fx/bindings.ts"),
            },
            formats: ["es"],
            fileName: (_format, entryName) => `${entryName}.js`,
        },
        rollupOptions: {
            external: ["three", /^arkbattle(?:\/|$)/],
        },
    },
});
