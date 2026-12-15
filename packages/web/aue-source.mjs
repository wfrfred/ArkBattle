import { existsSync } from "node:fs";
import path from "node:path";

/** Optional renderers bundle pinned AUE sources against BoardStage's Three.js. */
export function aueSourceResolve() {
    const root = path.resolve(import.meta.dirname, "vendor/aue/packages");
    const figure = path.join(root, "render/src/spine.js");
    const spine = path.join(root, "spine/src/index.js");
    const fx = path.join(root, "render/src/fx/player.js");
    if (!existsSync(figure) || !existsSync(spine) || !existsSync(fx)) {
        throw new Error(
            "AUE rendering sources are missing. From the ArkBattle root run: " +
                "git submodule update --init packages/web/vendor/aue",
        );
    }
    return {
        alias: [
            { find: /^@aue\/figure$/, replacement: figure },
            { find: /^@aue\/spine$/, replacement: spine },
            { find: /^@aue\/fx$/, replacement: fx },
        ],
        dedupe: ["three"],
    };
}
