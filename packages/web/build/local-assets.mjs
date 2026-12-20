import { readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";

export function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function record(value) {
    return isRecord(value) ? value : {};
}

export function readJson(file) {
    if (!file) {
        return undefined;
    }
    try {
        return JSON.parse(readFileSync(file, "utf8"));
    } catch {
        return undefined;
    }
}

export function publicAssetDirectory(mediaRoot) {
    return directory(path.join(mediaRoot, "public/assets"));
}

export function readBindingTable(bindingsRoot, relative) {
    const root = bindingsRoot && directory(bindingsRoot);
    const table = root && readJson(fileWithin(root, relative));
    return isRecord(table) ? table : undefined;
}

export function directory(file, relative) {
    try {
        const root = relative ? resolveWithin(file, relative) : realpathSync(file);
        return root && statSync(root).isDirectory() ? root : undefined;
    } catch {
        return undefined;
    }
}

// The explicitly linked asset directory is the boundary; child links must not substitute an unlisted file.
function resolveWithin(root, relative) {
    const pathInRoot = path.resolve(root, relative);
    const actual = path.relative(root, pathInRoot);
    if (actual === ".." || actual.startsWith(`..${path.sep}`) || path.isAbsolute(actual)) {
        return undefined;
    }
    return realpathSync(pathInRoot) === pathInRoot ? pathInRoot : undefined;
}

export function fileWithin(root, relative) {
    try {
        const file = resolveWithin(root, relative);
        return file && statSync(file).isFile() ? file : undefined;
    } catch {
        return undefined;
    }
}

export function localAsset(root, relative, contentType) {
    if (
        relative.includes("\\") ||
        relative.includes("\0") ||
        !relative.isWellFormed() ||
        (process.platform === "win32" && relative.includes(":"))
    ) {
        return undefined;
    }
    const parts = relative.split("/");
    if (parts.some((part) => part === "" || part === "." || part === "..")) {
        return undefined;
    }
    if (fileWithin(root, relative) === undefined) {
        return undefined;
    }
    return {
        url: parts.map(encodeURIComponent).join("/"),
        root,
        relative,
        contentType,
    };
}
