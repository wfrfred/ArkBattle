import { existsSync } from "node:fs";
import path from "node:path";

/** Resolve only the pinned Spine calculation and mesh-building modules.
 * AUE's workspace packages are not installed: the optional Spine entry bundles
 * these two source modules against the same Three.js instance as BoardStage.
 */
export function aueSourceResolve() {
    const root = path.resolve(import.meta.dirname, "vendor/aue/packages");
    const figure = path.join(root, "render/src/spine.js");
    const spine = path.join(root, "spine/src/index.js");
    if (!existsSync(figure) || !existsSync(spine)) {
        throw new Error(
            "AUE rendering sources are missing. From the ArkBattle root run: " +
                "git submodule update --init packages/web/vendor/aue",
        );
    }
    return {
        alias: [
            { find: /^@aue\/figure$/, replacement: figure },
            { find: /^@aue\/spine$/, replacement: spine },
        ],
        dedupe: ["three"],
    };
}
