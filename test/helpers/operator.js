import fixture from "../fixtures/arknights/main-mode-units.json" with { type: "json" };

export const tables = {
    characters: fixture.characters,
    skills: fixture.skills,
    ranges: fixture.ranges,
    equipment: { equipDict: fixture.equipment },
    battleEquipment: fixture.battleEquipment,
    favor: fixture.favor,
};
