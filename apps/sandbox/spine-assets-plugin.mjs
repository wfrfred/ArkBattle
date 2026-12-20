import { createLocalSpineAssets, SPINE_ASSET_PREFIX } from "arkbattle-web/build/media";
import { assetMiddleware } from "./local-assets.mjs";

export { createLocalSpineAssets, SPINE_ASSET_PREFIX };

export function createSpineAssetMiddleware(mediaRoot, bindingsRoot) {
    const source = createLocalSpineAssets(mediaRoot, true, bindingsRoot);
    return assetMiddleware(
        SPINE_ASSET_PREFIX,
        source?.files,
        new Map([
            ["manifest.json", source?.manifest],
            ["artwork.json", source?.artwork ?? {}],
            ...(source?.bindings ?? []),
        ]),
    );
}

/** Local development/preview only; build and public packages contain no linked assets. */
export function spineAssetsPlugin(mediaRoot, bindingsRoot) {
    const configure = (server) => {
        server.middlewares.use(createSpineAssetMiddleware(mediaRoot, bindingsRoot));
    };
    return {
        name: "arkbattle-local-spine-assets",
        apply: "serve",
        configureServer: configure,
        configurePreviewServer: configure,
    };
}
