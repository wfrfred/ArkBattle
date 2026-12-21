export interface LocalAsset {
    readonly url: string;
    readonly root: string;
    readonly relative: string;
    readonly contentType: string;
}

export interface LocalAssets {
    readonly files: ReadonlyMap<string, LocalAsset>;
    readonly manifest: Readonly<Record<string, unknown>>;
}

export interface LocalFxAssets extends LocalAssets {
    readonly manifest: LocalAssets["manifest"] & {
        readonly bindings?: Readonly<Record<string, string>>;
    };
    readonly bindings: ReadonlyMap<string, Readonly<Record<string, unknown>>>;
}

export interface LocalSpineAssets extends LocalAssets {
    readonly bindings: ReadonlyMap<string, Readonly<Record<string, unknown>>>;
    readonly artwork: Readonly<Record<string, unknown>> | undefined;
}

export const SPINE_ASSET_PREFIX: "/__arkbattle-spine/";
export const FX_ASSET_PREFIX: "/__arkbattle-fx/";
export function readUnitBodies(bindingsRoot?: string): Record<string, string> | undefined;
export function createLocalSpineAssets(
    mediaRoot: string,
    includeArtwork?: boolean,
    bindingsRoot?: string,
): LocalSpineAssets | undefined;
export function createLocalFxAssets(
    mediaRoot: string,
    bindingsRoot?: string,
): LocalFxAssets | undefined;
export function fileWithin(root: string, relative: string): string | undefined;
export function exportMedia(
    mediaRoot: string,
    outputDirectory: string,
    bindingsRoot?: string,
): Promise<void>;
