import { constants, copyFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildFxAssets, createLocalFxAssets, FX_ASSET_PREFIX, readUnitBodies } from "./fx.mjs";
import { fileWithin } from "./local-assets.mjs";
import { createLocalSpineAssets, SPINE_ASSET_PREFIX } from "./spine.mjs";

export {
    createLocalFxAssets,
    createLocalSpineAssets,
    fileWithin,
    FX_ASSET_PREFIX,
    readUnitBodies,
    SPINE_ASSET_PREFIX,
};

async function writeDocument(root, name, document) {
    await writeFile(path.join(root, name), JSON.stringify(document), { flag: "wx" });
}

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
            await writeDocument(root, name, document);
        }
    }
    if (source.bindings?.size) {
        await mkdir(path.join(root, "bindings"));
        for (const [name, document] of source.bindings) {
            await writeDocument(root, name, document);
        }
    }
}

export async function exportMedia(mediaRoot, outputDirectory, bindingsRoot) {
    const spine = createLocalSpineAssets(mediaRoot, true, bindingsRoot);
    const unitBodies = readUnitBodies(bindingsRoot);
    const fx = buildFxAssets(mediaRoot, unitBodies, bindingsRoot);
    if (!spine && !fx) throw new Error("No Spine or FX manifest available");

    const output = path.resolve(outputDirectory);
    await mkdir(output);
    if (unitBodies) await writeDocument(output, "unit-bodies.json", unitBodies);
    if (spine) await writeAssets(output, SPINE_ASSET_PREFIX, spine);
    if (fx) await writeAssets(output, FX_ASSET_PREFIX, fx);
}
