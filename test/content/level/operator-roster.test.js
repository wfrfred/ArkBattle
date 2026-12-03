// Contract: docs/architecture/content.md
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../dist/data/load.js";
import { createLevel } from "../../../dist/content/level/create.js";
import { initialize } from "../../../dist/core/battle/index.js";
import * as cards from "../../../dist/core/battle/deployment/deck/card/index.js";

const tables = await loadTables();
const sources = { tables, enemyDatabase: new Map(), tileDeploymentPrefabs: [] };
const level = {
    options: {
        initialCost: 99,
        maxCost: 99,
        costIncreaseTime: 1,
        characterLimit: 9,
        maxLifePoint: 3,
        moveMultiplier: 0.5,
        steeringEnabled: true,
        functionDisableMask: "NONE",
    },
    mapData: {
        tiles: [
            {
                tileKey: "tile_floor",
                heightType: "LOWLAND",
                buildableType: "MELEE",
                passableMask: "ALL",
                blackboard: null,
            },
            {
                tileKey: "tile_floor",
                heightType: "HIGHLAND",
                buildableType: "RANGED",
                passableMask: "FLY_ONLY",
                blackboard: null,
            },
        ],
        map: [[0, 1]],
    },
    waves: [],
    branches: null,
    enemyDbRefs: [],
    predefines: null,
};
const roster = [
    ["char_127_estell", 0],
    ["char_185_frncat", 0],
    ["char_199_yak", 0],
    ["char_469_indigo", 1],
    ["char_328_cammou", 1],
    ["char_347_jaksel", 0],
    ["char_193_frostl", 0],
    ["char_4041_chnut", 1],
    ["char_183_skgoat", 1],
    ["char_381_bubble", 0],
    ["char_150_snakek", 0],
    ["char_237_gravel", 0],
    ["char_4165_ctrail", 0],
    ["char_258_podego", 1],
    ["char_337_utage", 0],
    ["char_355_ethan", 0],
    ["char_484_robrta", 0],
];
const fiveStarRoster = [
    ["char_143_ghost", 0],
    ["char_496_wildmn", 0],
    ["char_367_swllow", 1],
    ["char_4166_varkis", 0],
    ["char_492_quercu", 1],
    ["char_325_bison", 0],
    ["char_194_leto", 0],
    ["char_219_meteo", 1],
];
const base = { elite: 2, level: 70, potential: 6, trust: 100, skillLevel: 10 };
function assemble(configuration, input = sources) {
    return createLevel(level, input, {
        roster: configuration,
        schedule: { actions: [], branches: [] },
        rngState: 11,
    });
}

function assertRosterDeployment(roster, configuration) {
    for (const skillIndex of [0, 1]) {
        for (const stage of [0, 1, 2, 3]) {
            const entries = roster.map(([id]) => {
                const module = stage && id !== "char_4165_ctrail"
                    ? { id: "uniequip_002_" + id.split("_")[2], level: stage }
                    : null;
                return { id, configuration: { ...configuration, skillIndex, module } };
            });
            const state = initialize(assemble(entries));
            const hand = [...cards.all(state)];
            assert.equal(hand.length, roster.length);
            for (const [index, card] of hand.entries()) {
                const [id, column] = roster[index];
                assert.equal(card.unitDefinition.id, id);
                assert.deepEqual(cards.positions(state, card.ref), [[column, 0]]);
                const result = cards.deploy(state, {
                    card: card.ref,
                    tilePosition: [column, 0],
                    direction: "RIGHT",
                    quote: null,
                    restrictions: [],
                });
                const deployed = result.value?.get(result.state);
                assert.equal(deployed?.definition.id, id);
                assert.equal(
                    deployed.skill.definition.id,
                    tables.characters[id].skills[skillIndex].skillId,
                );
            }
        }
    }
}

test("four-star operators deploy with both skills and each available normal module stage", () => {
    assertRosterDeployment(roster, base);
});

test("five-star operators deploy with both skills and each available normal module stage", () => {
    assertRosterDeployment(fiveStarRoster, { ...base, level: 80 });
});

test("four-star roster enforces promotion, mastery, potential and module unlocks", () => {
    for (const [id] of roster) {
        const configure = (overrides) =>
            assemble([
                { id, configuration: { ...base, skillIndex: 0, module: null, ...overrides } },
            ]);
        assert.doesNotThrow(() =>
            configure({ elite: 0, level: 1, potential: 1, trust: 0, skillLevel: 1 }),
        );
        for (const overrides of [
            { elite: 0, level: 45, skillIndex: 1, skillLevel: 1 },
            { elite: 1, level: 60, skillLevel: 8 },
            { level: 71 },
            { potential: 7 },
            { level: 39, module: { id: "uniequip_002_" + id.split("_")[2], level: 1 } },
        ])
            assert.throws(() => configure(overrides));
    }
});

test("five-star roster accepts unpromoted units and enforces its level and module boundaries", () => {
    for (const [id] of fiveStarRoster) {
        const configure = (overrides) =>
            assemble([
                {
                    id,
                    configuration: { ...base, level: 80, skillIndex: 0, module: null, ...overrides },
                },
            ]);
        assert.doesNotThrow(() =>
            configure({ elite: 0, level: 1, potential: 1, trust: 0, skillLevel: 1 }),
        );
        assert.throws(() => configure({ level: 81 }));
        assert.throws(() =>
            configure({ level: 49, module: { id: "uniequip_002_" + id.split("_")[2], level: 1 } }),
        );
    }
});

test("operators reject unimplemented modules even when the tables contain valid equipment", () => {
    for (const [id] of [...roster, ...fiveStarRoster]) {
        const supported = id === "char_4165_ctrail" ? "uniequip_002_utage" : "uniequip_002_" + id.split("_")[2];
        const unsupported = "fixture_future_" + id;
        const equipDict = tables.equipment.equipDict;
        const futureTables = {
            ...tables,
            equipment: {
                ...tables.equipment,
                equipDict: {
                    ...equipDict,
                    [unsupported]: { ...equipDict[supported], uniEquipId: unsupported },
                },
            },
            battleEquipment: {
                ...tables.battleEquipment,
                [unsupported]: tables.battleEquipment[supported],
            },
        };
        assert.throws(
            () =>
                createLevel(
                    level,
                    { ...sources, tables: futureTables },
                    {
                        roster: [
                            {
                                id,
                                configuration: {
                                    ...base,
                                    skillIndex: 0,
                                    module: { id: unsupported, level: 1 },
                                },
                            },
                        ],
                        schedule: { actions: [], branches: [] },
                        rngState: 11,
                    },
                ),
            /unsupported module/,
        );
    }
});


test("all supported skills declare their scheduling independently of the native skillType", () => {
    const exceptions = {
        char_180_amgoat: ["MANUAL", "CONTENT", "MANUAL"],
        char_311_mudrok: [null, "AUTO"],
        char_185_frncat: [null, "MANUAL"],
        char_347_jaksel: ["CONTENT", "MANUAL"],
        char_193_frostl: ["CONTENT", "MANUAL"],
        char_237_gravel: ["PASSIVE", "PASSIVE"],
        char_4165_ctrail: ["PASSIVE", "MANUAL"],
        char_337_utage: ["MANUAL", "PASSIVE"],
        char_355_ethan: [null, "MANUAL"],
        char_496_wildmn: ["PASSIVE", "MANUAL"],
        char_367_swllow: ["CONTENT", "MANUAL"],
        char_4166_varkis: ["CONTENT", "MANUAL"],
        char_219_meteo: ["CONTENT", "MANUAL"],
    };
    const cases = [
        ...[...roster, ...fiveStarRoster].flatMap(([id]) => [0, 1].map(skillIndex => ({
            id, configuration: { ...base, skillIndex, module: null },
        }))),
        ...[0, 1, 2].map(skillIndex => ({ id: "char_180_amgoat", configuration: { ...base, skillIndex, module: null } })),
        { id: "char_311_mudrok", configuration: { ...base, skillIndex: 1, module: null } },
        { id: "char_208_melan", configuration: { ...base, elite: 1, level: 55, skillLevel: 7, skillIndex: 0, module: null } },
    ];
    assert.equal(cases.length, 55);
    for (const entry of cases) {
        const { id, configuration: { skillIndex, skillLevel } } = entry;
        const skillId = tables.characters[id].skills[skillIndex].skillId;
        const record = tables.skills[skillId];
        const altered = { ...record, levels: record.levels.map((level, index) => index === skillLevel - 1
            ? { ...level, skillType: level.skillType === "MANUAL" || level.skillType === 2 ? "AUTO" : "MANUAL" }
            : level) };
        const input = { ...sources, tables: { ...tables, skills: { ...tables.skills, [skillId]: altered } } };
        const expected = exceptions[id] === undefined ? "MANUAL" : exceptions[id][skillIndex];
        const state = initialize(assemble([entry], input));
        const card = [...cards.all(state)][0];
        assert.equal(card.unitDefinition.skill.definition.activation?.trigger ?? null, expected, skillId);
    }
});
