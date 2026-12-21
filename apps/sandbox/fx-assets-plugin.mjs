import { createLocalFxAssets, FX_ASSET_PREFIX, readUnitBodies } from "arkbattle-web/build/media";
import { assetMiddleware } from "./local-assets.mjs";

export { createLocalFxAssets, FX_ASSET_PREFIX };

export function createFxAssetMiddleware(mediaRoot, bindingsRoot) {
    const source = createLocalFxAssets(mediaRoot, bindingsRoot);
    const fx = assetMiddleware(
        FX_ASSET_PREFIX,
        source?.files,
        new Map([["manifest.json", source?.manifest], ...(source?.bindings ?? [])]),
    );
    const bodies = assetMiddleware(
        "/unit-bodies.json",
        undefined,
        new Map([["", readUnitBodies(bindingsRoot)]]),
    );
    return (request, response, next) => {
        fx(request, response, () => bodies(request, response, next));
    };
}

export function fxAssetsPlugin(mediaRoot, bindingsRoot) {
    const configure = (server) => {
        server.middlewares.use(createFxAssetMiddleware(mediaRoot, bindingsRoot));
    };
    return {
        name: "arkbattle-local-fx-assets",
        configureServer: configure,
        configurePreviewServer: configure,
        generateBundle() {
            const bodies = readUnitBodies(bindingsRoot);
            if (bodies) {
                this.emitFile({
                    type: "asset",
                    fileName: "unit-bodies.json",
                    source: JSON.stringify(bodies),
                });
            }
        },
    };
}
