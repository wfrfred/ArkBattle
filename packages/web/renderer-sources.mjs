import { existsSync } from "node:fs";
import path from "node:path";

export function rendererSources() {
    const root = path.resolve(import.meta.dirname, "vendor/aue/packages");
    const figure = path.join(root, "render/src/spine.js");
    const spine = path.join(root, "spine/src/index.js");
    const fx = path.resolve(import.meta.dirname, "vendor/stronghold/public/js/render/vfx");
    if (![figure, spine, path.join(fx, "effect.js")].every(existsSync)) {
        throw new Error(
            "Missing renderer sources. From the ArkBattle root run: " +
                "git submodule update --init packages/web/vendor/aue packages/web/vendor/stronghold",
        );
    }
    return {
        alias: [
            { find: /^@aue\/figure$/, replacement: figure },
            { find: /^@aue\/spine$/, replacement: spine },
            {
                find: /^@stronghold\/(effect|geom|gl|library)$/,
                replacement: path.join(fx, "$1.js"),
            },
        ],
        dedupe: ["three"],
    };
}
