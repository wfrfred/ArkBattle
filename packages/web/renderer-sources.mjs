import { existsSync } from "node:fs";
import path from "node:path";

export function rendererSources() {
    const root = path.resolve(import.meta.dirname, "vendor/aue/packages");
    const figure = path.join(root, "render/src/spine.js");
    const spine = path.join(root, "spine/src/index.js");
    const render = path.resolve(import.meta.dirname, "vendor/stronghold/public/js/render");
    const sources = [
        figure,
        spine,
        path.join(render, "vfx/effect.js"),
        path.join(render, "board3d/load.js"),
        path.join(render, "board3d/obj.js"),
        path.join(render, "board3d/layout.js"),
        path.join(render, "board3d/materials.js"),
    ];
    if (!sources.every(existsSync)) {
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
                replacement: path.join(render, "vfx/$1.js"),
            },
            {
                find: /^@stronghold\/board3d\/(load|materials|obj|layout)$/,
                replacement: path.join(render, "board3d/$1.js"),
            },
        ],
        dedupe: ["three"],
    };
}
