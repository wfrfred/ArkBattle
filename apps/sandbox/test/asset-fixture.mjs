import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PassThrough } from "node:stream";

export function put(root, relative, text = "fixture") {
    const file = path.join(root, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
}

export function request(middleware, url, method = "GET") {
    return new Promise((resolve, reject) => {
        const response = new PassThrough();
        const chunks = [];
        const headers = {};
        response.statusCode = 200;
        response.setHeader = (name, value) => {
            headers[name] = value;
        };
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("error", reject);
        response.on("end", () =>
            resolve({
                status: response.statusCode,
                headers,
                body: Buffer.concat(chunks).toString("utf8"),
            }),
        );
        middleware({ url, method }, response, () => resolve({ next: true }));
    });
}
