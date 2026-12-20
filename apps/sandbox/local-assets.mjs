import { createReadStream } from "node:fs";
import { fileWithin } from "arkbattle-web/build/media";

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
