import { constants, copyFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createLocalFxAssets, FX_ASSET_PREFIX } from "./fx.mjs";
import { fileWithin } from "./local-assets.mjs";
import { createLocalSpineAssets, SPINE_ASSET_PREFIX } from "./spine.mjs";

export {
    createLocalFxAssets,
    createLocalSpineAssets,
    fileWithin,
    FX_ASSET_PREFIX,
    SPINE_ASSET_PREFIX,
};

async function writeAssets(outputDirectory, prefix, source) {
    const root = path.join(outputDirectory, prefix);
    await mkdir(root);
    for (const { root: input, relative } of source.files.values()) {
        // Static hosts decode the manifest URL once. Keep original names on disk.
        const destination = path.join(root, relative);
        await mkdir(path.dirname(destination), { recursive: true });
        const file = fileWithin(input, relative);
        if (!file) throw new Error(`Media file no longer available: ${relative}`);
        await copyFile(file, destination, constants.COPYFILE_EXCL);
    }
    for (const [name, document] of Object.entries({
        "manifest.json": source.manifest,
        "artwork.json": source.artwork,
    })) {
        if (document !== undefined) {
            await writeFile(path.join(root, name), JSON.stringify(document), { flag: "wx" });
        }
    }
}

export async function exportMedia(mediaRoot, outputDirectory) {
    const spine = createLocalSpineAssets(mediaRoot, true);
    const fx = createLocalFxAssets(mediaRoot);
    if (!spine && !fx) throw new Error("No Spine or FX manifest available");

    const output = path.resolve(outputDirectory);
    await mkdir(output);
    if (spine) await writeAssets(output, SPINE_ASSET_PREFIX, spine);
    if (fx) await writeAssets(output, FX_ASSET_PREFIX, fx);
}
