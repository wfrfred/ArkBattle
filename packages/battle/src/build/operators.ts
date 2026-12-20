import { globSync } from "node:fs";
import { dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type {
    Configuration,
    SkillSelection,
} from "../content/operators/common/parameters/configuration.js";
import { operatorFactories } from "../content/operators/catalog.js";
import type { OperatorFactory } from "../content/operators/resolver.js";
import { UnsupportedModuleError } from "../content/operators/common/parameters/resolve.js";
import { captureReads } from "./records.js";
import { assertPositiveSafeInteger } from "../core/common/assert.js";
import { denseArray, nonemptyString, record, type JsonObject } from "../data/json.js";
import type { Tables } from "../data/tables.js";

export interface PreparedOperator {
    readonly specifier: string;
    readonly tables: Omit<Tables, "ranges" | "favor">;
    readonly moduleIds: readonly string[];
}

function skillSelections(character: JsonObject, skills: JsonObject): SkillSelection[] {
    const common = denseArray(character.allSkillLvlup, "shared skill upgrades");
    const slots = denseArray(character.skills, "operator skills");
    if (slots.length === 0) {
        throw new RangeError("operator has no skills to trace");
    }

    return slots.map((value, skillIndex) => {
        const slot = record(value, "skill slot");
        const id = nonemptyString(slot.skillId, "skill id");
        const mastery = denseArray(slot.levelUpCostCond, "skill mastery upgrades");
        const levels = denseArray(record(skills[id], id).levels, "skill levels");

        return {
            skillIndex,
            skillLevel: Math.min(levels.length, 1 + common.length + mastery.length),
        };
    });
}

function traceOperator(operatorId: string, resolve: OperatorFactory, tables: Tables) {
    const characters: Record<string, unknown> = {};
    const skills: Record<string, unknown> = {};
    const traced = {
        ...tables,
        characters: captureReads(tables.characters, characters),
        skills: captureReads(tables.skills, skills),
    };

    const character = record(traced.characters[operatorId], operatorId);
    const phases = denseArray(character.phases, "operator phases");
    const elite = phases.length - 1;
    if (elite !== 0 && elite !== 1 && elite !== 2) {
        throw new RangeError(`Invalid elite phase for ${operatorId}`);
    }

    const level = record(phases[elite], "operator phase").maxLevel;
    assertPositiveSafeInteger(level, "operator max level");
    const configuration = { elite, level, potential: 1, trust: 200 } as const;
    const selections = skillSelections(character, traced.skills);

    // Token dependencies can vary with both the skill slot and the equipped module.
    function trace(module: Configuration["module"]) {
        for (const skill of selections) {
            resolve({ ...configuration, module, ...skill }, traced);
        }
    }

    trace(null);

    const moduleIds: string[] = [];
    const equipDict: Record<string, unknown> = {};
    const battleEquipment: Record<string, unknown> = {};
    const charEquip = record(tables.equipment.charEquip, "operator equipment");

    for (const key of denseArray(charEquip[operatorId] ?? [], "operator modules")) {
        const id = nonemptyString(key, "module id");
        const battle = tables.battleEquipment[id];
        if (battle == null) {
            continue;
        }

        const moduleLevel = denseArray(record(battle, id).phases, "module phases").length;
        if (moduleLevel === 0) {
            continue;
        }
        if (moduleLevel !== 1 && moduleLevel !== 2 && moduleLevel !== 3) {
            throw new RangeError(`Invalid module level for ${id}`);
        }

        try {
            trace({ id, level: moduleLevel });
        } catch (error) {
            if (error instanceof UnsupportedModuleError) {
                continue;
            }

            throw error;
        }

        moduleIds.push(id);
        equipDict[id] = record(tables.equipment.equipDict, "module equipment table")[id];
        battleEquipment[id] = battle;
    }

    return { moduleIds, tables: { characters, skills, equipment: { equipDict }, battleEquipment } };
}

export async function prepareOperators(
    tables: Tables,
    ids: readonly string[] = [...operatorFactories.keys()],
): Promise<ReadonlyMap<string, PreparedOperator>> {
    const root = new URL("../content/operators/", import.meta.url);
    const requested = new Set(ids);
    const operators = new Map<string, PreparedOperator>();

    for (const file of globSync("*/*/*/unit.js", { cwd: fileURLToPath(root) }).sort()) {
        const path = dirname(file).split(sep).join("/");
        const parameters = record(
            await import(new URL(path + "/parameters.js", root).href),
            "operator parameters",
        );
        const id = nonemptyString(parameters.operatorId, "operator id");
        if (operators.has(id)) {
            throw new RangeError(`duplicate operator module ${id}`);
        }
        if (!requested.has(id)) {
            continue;
        }

        const factory = operatorFactories.get(id);
        if (!factory) {
            throw new RangeError(`unsupported operator content ${id}`);
        }

        operators.set(id, {
            specifier: "arkbattle/content/operators/" + path,
            ...traceOperator(id, factory, tables),
        });
    }

    for (const id of requested) {
        if (!operators.has(id)) {
            throw new RangeError(`missing operator module ${id}`);
        }
    }

    return operators;
}
