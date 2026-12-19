import { createReadStream, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";

export function record(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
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

export function directory(file, relative) {
    try {
        const root = relative ? resolveWithin(file, relative) : realpathSync(file);
        return root && statSync(root).isDirectory() ? root : undefined;
    } catch {
        return undefined;
    }
}

// The explicitly linked asset directory is the boundary; child links may not escape it.
function resolveWithin(root, relative) {
    const file = realpathSync(path.join(root, relative));
    const actual = path.relative(root, file);
    if (actual === ".." || actual.startsWith(`..${path.sep}`) || path.isAbsolute(actual)) {
        return undefined;
    }
    return file;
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
    if (relative.includes("\\") || relative.includes("\0")) {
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

export function assetMiddleware(prefix, files, documents) {
    return (request, response, next) => {
        const url = request.url?.split("?")[0];
        if (!url?.startsWith(prefix)) {
            next();
            return;
        }
        if (request.method !== "GET" && request.method !== "HEAD") {
            response.statusCode = 405;
            response.end();
            return;
        }
        const relative = url.slice(prefix.length);
        response.setHeader("Cache-Control", "no-store");
        const document = documents.get(relative);
        if (document !== undefined) {
            response.setHeader("Content-Type", "application/json; charset=utf-8");
            response.end(request.method === "HEAD" ? undefined : JSON.stringify(document));
            return;
        }
        const file = files?.get(relative);
        const resolved = file && fileWithin(file.root, file.relative);
        if (!resolved) {
            response.statusCode = 404;
            response.end();
            return;
        }
        response.setHeader("Content-Type", file.contentType);
        if (request.method === "HEAD") {
            response.end();
            return;
        }
        const stream = createReadStream(resolved);
        stream.on("error", () => {
            if (!response.headersSent) {
                response.statusCode = 404;
            }
            response.end();
        });
        stream.pipe(response);
    };
}
