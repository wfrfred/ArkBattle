import path from "node:path";
import { createServer } from "vite";
import { aueSourceResolve } from "../aue-source.mjs";

export function createWebServer() {
    return createServer({
        root: path.resolve(import.meta.dirname, ".."),
        configFile: false,
        resolve: aueSourceResolve(),
        ssr: { external: ["arkbattle", "arkbattle-web", "three"] },
        optimizeDeps: { noDiscovery: true },
        server: { middlewareMode: true, hmr: false, ws: false },
        appType: "custom",
        logLevel: "error",
    });
}
