import { createLocalSpineAssets, SPINE_ASSET_PREFIX } from "arkbattle-web/build/media";
import { assetMiddleware } from "./local-assets.mjs";

export { createLocalSpineAssets, SPINE_ASSET_PREFIX };

export function createSpineAssetMiddleware(mediaRoot) {
    const source = createLocalSpineAssets(mediaRoot, true);
    return assetMiddleware(
        SPINE_ASSET_PREFIX,
        source?.files,
        new Map([
            ["manifest.json", source?.manifest],
            ["artwork.json", source?.artwork ?? {}],
        ]),
    );
}

/** Local development/preview only; build and public packages contain no linked assets. */
export function spineAssetsPlugin(mediaRoot) {
    const configure = (server) => {
        server.middlewares.use(createSpineAssetMiddleware(mediaRoot));
    };
    return {
        name: "arkbattle-local-spine-assets",
        apply: "serve",
        configureServer: configure,
        configurePreviewServer: configure,
    };
}
