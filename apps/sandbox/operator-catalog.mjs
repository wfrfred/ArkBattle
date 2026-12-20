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

function operatorOption(id, moduleIds, tables) {
    const character = tables.characters[id];
    const maxLevels = character.phases.map((phase) => phase.maxLevel);
    const skills = character.skills.map((slot) => skillOption(character, slot, tables));
    const skillIndex = skills.length - 1;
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

    const modules = [];
    for (const key of tables.equipment.charEquip[id] ?? []) {
        if (!tables.battleEquipment[key]?.phases.length) continue;
        modules.push({ ...moduleOption(key, tables), supported: moduleIds.includes(key) });
    }

    const { profession: professionId, subProfessionId: branchId } = character;
    return {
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
    };
}

export function operatorCatalog(tables, operatorModules) {
    return [...operatorModules].map(([id, modules]) => operatorOption(id, modules, tables));
}
