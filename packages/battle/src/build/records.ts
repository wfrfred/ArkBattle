import type { JsonObject } from "../data/json.js";

export function captureReads(table: JsonObject, selected: Record<string, unknown>): JsonObject {
    return new Proxy(table, {
        get(target, key): unknown {
            if (typeof key !== "string") {
                return Reflect.get(target, key);
            }

            const value = target[key];
            selected[key] = value;

            return value;
        },
    });
}
