import type { JsonObject } from "./json.js";

export interface Tables {
    readonly characters: JsonObject;
    readonly skills: JsonObject;
    readonly ranges: JsonObject;
    readonly equipment: JsonObject;
    readonly battleEquipment: JsonObject;
    readonly favor: JsonObject;
}
