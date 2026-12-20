import { createLocalFxAssets, FX_ASSET_PREFIX } from "arkbattle-web/build/media";
import { assetMiddleware } from "./local-assets.mjs";

export { createLocalFxAssets, FX_ASSET_PREFIX };

export function createFxAssetMiddleware(mediaRoot, bindingsRoot) {
    const source = createLocalFxAssets(mediaRoot, bindingsRoot);
    return assetMiddleware(
        FX_ASSET_PREFIX,
        source?.files,
        new Map([["manifest.json", source?.manifest]]),
    );
}

export function fxAssetsPlugin(mediaRoot, bindingsRoot) {
    const configure = (server) => {
        server.middlewares.use(createFxAssetMiddleware(mediaRoot, bindingsRoot));
    };
    return {
        name: "arkbattle-local-fx-assets",
        apply: "serve",
        configureServer: configure,
        configurePreviewServer: configure,
    };
}
