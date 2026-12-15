import { existsSync, globSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
    isUnlocked,
    parseUnlock,
} from "arkbattle/content/operators/common/parameters/configuration.js";

const professions = {
    CASTER: "术师",
    MEDIC: "医疗",
    PIONEER: "先锋",
    SNIPER: "狙击",
    SPECIAL: "特种",
    SUPPORT: "辅助",
    TANK: "重装",
    WARRIOR: "近卫",
};

function skillOption(character, slot, tables) {
    const { skillId: id } = slot;
    const { levels } = tables.skills[id];
    const unlock = parseUnlock(slot.unlockCond);
    const requirements = [unlock];
    for (const upgrade of [...character.allSkillLvlup, ...slot.levelUpCostCond]) {
        const previous = requirements.at(-1);
        const next = parseUnlock(upgrade.unlockCond);
        requirements.push(isUnlocked(next, previous) ? previous : next);
    }
    return {
        id,
        name: levels[0].name,
        unlock,
        levels: requirements.slice(0, levels.length),
    };
}

function moduleOption(id, tables) {
    const raw = tables.equipment.equipDict[id];
    const trust = tables.battleEquipment[id].phases.map(({ equipLevel }) => {
        const points = raw.unlockFavors === null ? 0 : raw.unlockFavors[equipLevel];
        return tables.favor.favorFrames.find(({ data }) => data.favorPoint >= points).data.percent;
    });
    return {
        id,
        name: raw.uniEquipName,
        icon: raw.typeIcon,
        type: raw.typeName2,
        unlock: parseUnlock({ phase: raw.unlockEvolvePhase, level: raw.unlockLevel }),
        trust,
    };
}

function captureReads(source, records) {
    return new Proxy(source, {
        get(target, key) {
            records[key] = target[key];
            return target[key];
        },
    });
}

function prepareOperator({ operatorId: id, resolve }, tables) {
    const character = tables.characters[id];
    const maxLevels = character.phases.map((phase) => phase.maxLevel);
    const skills = character.skills.map((slot) => skillOption(character, slot, tables));
    const skillIndex = id === "char_311_mudrok" ? 1 : skills.length - 1;
    const initial = {
        id,
        elite: maxLevels.length - 1,
        level: maxLevels.at(-1),
        potential: 1,
        trust: 100,
        module: null,
        skillIndex,
        skillLevel: skills[skillIndex].levels.length,
    };

    // Token characters and their skills can be selected by content code outside the owner's slots.
    const characters = {};
    const skillRecords = {};
    const traced = {
        ...tables,
        characters: captureReads(tables.characters, characters),
        skills: captureReads(tables.skills, skillRecords),
    };
    for (const [index, skill] of skills.entries()) {
        resolve({ ...initial, skillIndex: index, skillLevel: skill.levels.length }, traced);
    }

    const modules = [];
    const equipDict = {};
    const battleEquipment = {};
    for (const key of tables.equipment.charEquip[id] ?? []) {
        if (!tables.battleEquipment[key]?.phases.length) continue;
        const option = moduleOption(key, tables);
        const module = { id: key, level: option.trust.length };
        try {
            resolve({ ...initial, trust: 200, module }, traced);
        } catch (error) {
            if (!(
                error instanceof RangeError &&
                error.message === `unsupported module ${key} for ${id}`
            )) {
                throw error;
            }
            modules.push({ ...option, supported: false });
            continue;
        }
        modules.push({ ...option, supported: true });
        equipDict[key] = tables.equipment.equipDict[key];
        battleEquipment[key] = tables.battleEquipment[key];
    }

    const { profession: professionId, subProfessionId: branchId } = character;
    return {
        option: {
            id,
            name: character.name,
            professionId,
            branchId,
            profession: professions[professionId],
            branch: tables.equipment.subProfDict[branchId].subProfessionName,
            rarity: Number(character.rarity.slice("TIER_".length)),
            maxLevels,
            maxPotential: character.potentialRanks.length + 1,
            skills,
            modules,
            initial,
        },
        tables: { characters, skills: skillRecords, equipment: { equipDict }, battleEquipment },
    };
}

export async function prepareOperators(tables) {
    const root = fileURLToPath(import.meta.resolve("arkbattle/content/operators"));
    const operators = new Map();
    for (const file of globSync("*/*/*/unit.js", { cwd: root }).sort()) {
        const directory = path.dirname(file);
        const specifier = "arkbattle/content/operators/" + directory.split(path.sep).join("/");
        const parameters = await import(`${specifier}/parameters.js`);
        const { operatorId: id, tokenId } = parameters;
        if (operators.has(id)) throw new Error(`Duplicate operator ${id}`);
        const talent = existsSync(path.join(root, directory, "talent.js"))
            ? await import(`${specifier}/talent.js`)
            : undefined;
        operators.set(id, {
            ...prepareOperator(parameters, tables),
            specifier,
            tokenId,
            hasRosterEffects: typeof talent?.createRosterEffects === "function",
        });
    }
    return operators;
}
