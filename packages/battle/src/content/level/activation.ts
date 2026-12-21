import type { InitialUnit } from "../../core/battle/index.js";
import type { Operation } from "../../core/battle/schedule/index.js";
import { at } from "../../core/battlefield/occupancy.js";
import { add, initialize, remove } from "../../core/unit/index.js";
import { denseArray, isRecord, record, type JsonObject } from "../../data/json.js";
import type { Tables } from "../../data/tables.js";
import { parsePredefined } from "./predefined.js";
import type { ActivationResolver } from "./schedule.js";

export function* hiddenTokens(level: JsonObject) {
    if (level.predefines == null) {
        return;
    }

    const source = record(level.predefines, "level predefines");

    for (const raw of denseArray(source.tokenInsts, "predefined token instances")) {
        const instance = record(raw, "predefined token");
        const config = instance.inst;
        if (
            instance.hidden === true &&
            isRecord(config) &&
            typeof config.characterKey === "string"
        ) {
            yield { instance, id: config.characterKey };
        }
    }
}

function hiddenInstance(level: JsonObject, alias: string): JsonObject {
    for (const { instance, id } of hiddenTokens(level)) {
        const name = instance.alias == null || instance.alias === "" ? id : instance.alias;
        if (name === alias) {
            return instance;
        }
    }

    throw new RangeError(`unknown hidden token ${alias}`);
}

function activate(unit: InitialUnit): Operation["execute"] {
    const { tile } = unit.initial.occupancy!;

    return (battle) => {
        const previous = at(battle.battlefield, tile)?.occupant;
        // Each alias owns one compiled definition, even when several aliases use the same device.
        if (previous?.get(battle)?.definition === unit.definition) {
            battle = remove(battle, previous, { reason: "SCRIPT" });
        }

        if (at(battle.battlefield, tile)?.occupant) {
            return { state: battle, value: true };
        }

        const created = initialize(battle, unit);

        return { state: add(created.state, created.value), value: true };
    };
}

export function createActivationResolver(
    level: JsonObject,
    tables: Pick<Tables, "characters" | "skills">,
): ActivationResolver {
    const activations = new Map<string, Operation["execute"]>();

    return (alias) => {
        const existing = activations.get(alias);
        if (existing) {
            return existing;
        }

        const instance = hiddenInstance(level, alias);
        const creation = parsePredefined(instance, tables);
        if (creation.type !== "UNIT" || creation.unit.definition.occupancy?.slot !== "OCCUPANT") {
            throw new TypeError(`unsupported predefined activation ${alias}`);
        }

        const execute = activate(creation.unit);
        activations.set(alias, execute);

        return execute;
    };
}
