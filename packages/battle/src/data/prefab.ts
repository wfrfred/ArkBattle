import { denseArray, nonemptyString, record, type JsonObject } from "./json.js";

export interface PrefabExtraction {
    readonly prefabKey: string;
    readonly components: readonly JsonObject[];
    readonly objects: ReadonlyMap<string, JsonObject>;
}

export function parsePrefabExtraction(value: unknown): PrefabExtraction {
    const source = record(value, "prefab extraction");
    const prefabKey = nonemptyString(source.prefabKey, "prefab extraction prefabKey");
    const components: JsonObject[] = [];
    const objects = new Map<string, JsonObject>();

    for (const [index, value] of denseArray(source.components, "prefab components").entries()) {
        const component = record(value, `prefab component ${index}`);
        const fields = record(component.fields, `prefab component ${index} fields`);
        components.push(fields);

        if (component.object !== undefined) {
            const object = record(component.object, `prefab component ${index} object`);
            const id = nonemptyString(object.id, `prefab component ${index} object id`);
            if (objects.has(id)) {
                throw new TypeError(`invalid prefab component object id at index ${index}`);
            }

            objects.set(id, fields);
        }
    }

    return { prefabKey, components, objects };
}

export function getPrefabComponent(source: PrefabExtraction, field: string): JsonObject {
    const matches = source.components.filter((value) => Object.hasOwn(value, field));
    if (matches.length !== 1) {
        throw new TypeError(`${source.prefabKey} requires one component with ${field}`);
    }

    return matches[0]!;
}
