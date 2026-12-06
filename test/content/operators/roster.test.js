// Contract: [content](../../../docs/architecture/content.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../dist/data/load.js";
import { initialize, initialCard } from "../../../dist/core/battle/index.js";
import * as cards from "../../../dist/core/battle/deployment/deck/card/index.js";
import { create as createMap } from "../../../dist/core/battlefield/map/map.js";
import { create as createTile } from "../../../dist/core/battlefield/map/tile.js";
import { Tiles } from "../../../dist/core/battlefield/map/tiles.js";
import { normal } from "../../../dist/content/terrain/definition.js";
import { secondsToTicks } from "../../../dist/core/tick.js";
import * as estelle from "../../../dist/content/operators/guard/centurion/estelle/parameters.js";
import * as estelleUnit from "../../../dist/content/operators/guard/centurion/estelle/unit.js";
import * as mousse from "../../../dist/content/operators/guard/arts-fighter/mousse/parameters.js";
import * as mousseUnit from "../../../dist/content/operators/guard/arts-fighter/mousse/unit.js";
import * as matterhorn from "../../../dist/content/operators/defender/protector/matterhorn/parameters.js";
import * as matterhornUnit from "../../../dist/content/operators/defender/protector/matterhorn/unit.js";
import * as indigo from "../../../dist/content/operators/caster/mystic-caster/indigo/parameters.js";
import * as indigoUnit from "../../../dist/content/operators/caster/mystic-caster/indigo/unit.js";
import * as click from "../../../dist/content/operators/caster/mech-accord-caster/click/parameters.js";
import * as clickUnit from "../../../dist/content/operators/caster/mech-accord-caster/click/unit.js";
import * as jackie from "../../../dist/content/operators/guard/fighter/jackie/parameters.js";
import * as jackieUnit from "../../../dist/content/operators/guard/fighter/jackie/unit.js";
import * as frostleaf from "../../../dist/content/operators/guard/lord/frostleaf/parameters.js";
import * as frostleafUnit from "../../../dist/content/operators/guard/lord/frostleaf/unit.js";
import * as chestnut from "../../../dist/content/operators/medic/wandering-medic/chestnut/parameters.js";
import * as chestnutUnit from "../../../dist/content/operators/medic/wandering-medic/chestnut/unit.js";
import * as earthspirit from "../../../dist/content/operators/supporter/decel-binder/earthspirit/parameters.js";
import * as earthspiritUnit from "../../../dist/content/operators/supporter/decel-binder/earthspirit/unit.js";
import * as bubble from "../../../dist/content/operators/defender/protector/bubble/parameters.js";
import * as bubbleUnit from "../../../dist/content/operators/defender/protector/bubble/unit.js";
import * as cuora from "../../../dist/content/operators/defender/protector/cuora/parameters.js";
import * as cuoraUnit from "../../../dist/content/operators/defender/protector/cuora/unit.js";
import * as gravel from "../../../dist/content/operators/specialist/executor/gravel/parameters.js";
import * as gravelUnit from "../../../dist/content/operators/specialist/executor/gravel/unit.js";
import * as cloudtrail from "../../../dist/content/operators/specialist/skyranger/cloudtrail/parameters.js";
import * as cloudtrailUnit from "../../../dist/content/operators/specialist/skyranger/cloudtrail/unit.js";
import * as podenco from "../../../dist/content/operators/supporter/decel-binder/podenco/parameters.js";
import * as podencoUnit from "../../../dist/content/operators/supporter/decel-binder/podenco/unit.js";
import * as utage from "../../../dist/content/operators/guard/soloblade/utage/parameters.js";
import * as utageUnit from "../../../dist/content/operators/guard/soloblade/utage/unit.js";
import * as ethan from "../../../dist/content/operators/specialist/ambusher/ethan/parameters.js";
import * as ethanUnit from "../../../dist/content/operators/specialist/ambusher/ethan/unit.js";
import * as roberta from "../../../dist/content/operators/supporter/artificer/roberta/parameters.js";
import * as robertaUnit from "../../../dist/content/operators/supporter/artificer/roberta/unit.js";
import * as specter from "../../../dist/content/operators/guard/centurion/specter/parameters.js";
import * as specterUnit from "../../../dist/content/operators/guard/centurion/specter/unit.js";
import * as wildMane from "../../../dist/content/operators/vanguard/charger/wild-mane/parameters.js";
import * as wildManeUnit from "../../../dist/content/operators/vanguard/charger/wild-mane/unit.js";
import * as greythroat from "../../../dist/content/operators/sniper/marksman/greythroat/parameters.js";
import * as greythroatUnit from "../../../dist/content/operators/sniper/marksman/greythroat/unit.js";
import * as varkis from "../../../dist/content/operators/guard/centurion/varkis/parameters.js";
import * as varkisUnit from "../../../dist/content/operators/guard/centurion/varkis/unit.js";
import * as quercus from "../../../dist/content/operators/supporter/abjurer/quercus/parameters.js";
import * as quercusUnit from "../../../dist/content/operators/supporter/abjurer/quercus/unit.js";
import * as bison from "../../../dist/content/operators/defender/protector/bison/parameters.js";
import * as bisonUnit from "../../../dist/content/operators/defender/protector/bison/unit.js";
import * as lappland from "../../../dist/content/operators/guard/lord/lappland/parameters.js";
import * as lapplandUnit from "../../../dist/content/operators/guard/lord/lappland/unit.js";
import * as leto from "../../../dist/content/operators/guard/lord/leto/parameters.js";
import * as letoUnit from "../../../dist/content/operators/guard/lord/leto/unit.js";
import * as meteorite from "../../../dist/content/operators/sniper/artilleryman/meteorite/parameters.js";
import * as meteoriteUnit from "../../../dist/content/operators/sniper/artilleryman/meteorite/unit.js";
import * as eyjafjalla from "../../../dist/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import * as eyjafjallaUnit from "../../../dist/content/operators/caster/core-caster/eyjafjalla/unit.js";
import * as mudrock from "../../../dist/content/operators/defender/juggernaut/mudrock/parameters.js";
import * as mudrockUnit from "../../../dist/content/operators/defender/juggernaut/mudrock/unit.js";
import * as caleido from "../../../dist/content/operators/defender/primal-protector/caleido/parameters.js";
import * as caleidoUnit from "../../../dist/content/operators/defender/primal-protector/caleido/unit.js";
import * as branch from "../../../dist/content/operators/defender/juggernaut/branch/parameters.js";
import * as branchUnit from "../../../dist/content/operators/defender/juggernaut/branch/unit.js";
import * as melantha from "../../../dist/content/operators/guard/dreadnought/melantha/parameters.js";
import * as melanthaUnit from "../../../dist/content/operators/guard/dreadnought/melantha/unit.js";

const tables = await loadTables();

// The actual coverage list belongs to this test, not to production Content.
function entry(parameters, unit, column) {
    return { id: parameters.operatorId, resolve: parameters.resolve, unit, column };
}
const roster = [
    entry(estelle, estelleUnit, 0),
    entry(mousse, mousseUnit, 0),
    entry(matterhorn, matterhornUnit, 0),
    entry(indigo, indigoUnit, 1),
    entry(click, clickUnit, 1),
    entry(jackie, jackieUnit, 0),
    entry(frostleaf, frostleafUnit, 0),
    entry(chestnut, chestnutUnit, 1),
    entry(earthspirit, earthspiritUnit, 1),
    entry(bubble, bubbleUnit, 0),
    entry(cuora, cuoraUnit, 0),
    entry(gravel, gravelUnit, 0),
    entry(cloudtrail, cloudtrailUnit, 0),
    entry(podenco, podencoUnit, 1),
    entry(utage, utageUnit, 0),
    entry(ethan, ethanUnit, 0),
    entry(roberta, robertaUnit, 0),
];
const fiveStarRoster = [
    entry(specter, specterUnit, 0),
    entry(wildMane, wildManeUnit, 0),
    entry(greythroat, greythroatUnit, 1),
    entry(varkis, varkisUnit, 0),
    entry(quercus, quercusUnit, 1),
    entry(bison, bisonUnit, 0),
    entry(leto, letoUnit, 0),
    entry(lappland, lapplandUnit, 0),
    entry(meteorite, meteoriteUnit, 1),
    entry(branch, branchUnit, 0),
    entry(caleido, caleidoUnit, 0),
];
const eyja = entry(eyjafjalla, eyjafjallaUnit, 1);
const mud = entry(mudrock, mudrockUnit, 0);
const mel = entry(melantha, melanthaUnit, 0);

const base = { elite: 2, level: 70, potential: 6, trust: 100, skillLevel: 10 };
function card(entry, configuration, source = tables) {
    const p = entry.resolve(configuration, source);
    const definition = entry.unit.createCard(p);
    assert.equal(definition.dp.parameters.cost, p.attributes.cost, entry.id);
    assert.equal(definition.supply.cooldown, secondsToTicks(p.attributes.redeployTime), entry.id);
    return initialCard({ definition, unitDefinition: entry.unit.create(p) });
}

function battle(initialCards) {
    const tiles = Tiles.empty()
        .add(createTile({ terrain: normal.create({}), initial: {
            elevation: "LOWLAND", placement: "MELEE", passability: "ALL", walkCost: 1,
            allowsBlocking: true, siteCondition: null, collision: null,
        } }))
        .add(createTile({ terrain: normal.create({}), initial: {
            elevation: "HIGHLAND", placement: "RANGED", passability: "FLY_ONLY", walkCost: 1,
            allowsBlocking: false, siteCondition: null, collision: null,
        } }));
    return initialize({
        map: createMap(1, 2, tiles, [], []), moveMultiplier: 1, pushMultiplier: 0.5, rngState: 11,
        schedule: { waves: [], branches: {} }, lifePoints: { balance: 3, temporary: 0 },
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: 30 }, slot: { limit: 9 } },
        initialCards, initialEffects: [], initialUnits: [],
    });
}

function assertRosterDeployment(roster, configuration) {
    for (const skillIndex of [0, 1]) {
        for (const stage of [0, 1, 2, 3]) {
            const handCards = roster.map(entry => {
                const { id } = entry;
                const module = stage && id !== "char_4165_ctrail"
                    ? { id: "uniequip_002_" + id.split("_")[2], level: stage }
                    : null;
                return card(entry, { ...configuration, skillIndex, module });
            });
            const state = battle(handCards);
            const hand = [...cards.all(state)];
            assert.equal(hand.length, roster.length);
            for (const [index, card] of hand.entries()) {
                const { id, column } = roster[index];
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
    for (const entry of roster) {
        const configure = (overrides) =>
            entry.resolve({ ...base, skillIndex: 0, module: null, ...overrides }, tables);
        assert.doesNotThrow(() =>
            configure({ elite: 0, level: 1, potential: 1, trust: 0, skillLevel: 1 }),
        );
        for (const overrides of [
            { elite: 0, level: 45, skillIndex: 1, skillLevel: 1 },
            { elite: 1, level: 60, skillLevel: 8 },
            { level: 71 },
            { potential: 7 },
            { level: 39, module: { id: "uniequip_002_" + entry.id.split("_")[2], level: 1 } },
        ])
            assert.throws(() => configure(overrides));
    }
});

test("five-star roster accepts unpromoted units and enforces its level and module boundaries", () => {
    for (const entry of fiveStarRoster) {
        const module = { id: "uniequip_002_" + entry.id.split("_")[2], level: 1 };
        const configure = (overrides) =>
            entry.resolve({ ...base, level: 80, skillIndex: 0, module: null, ...overrides }, tables);
        assert.doesNotThrow(() =>
            configure({ elite: 0, level: 1, potential: 1, trust: 0, skillLevel: 1 }),
        );
        assert.throws(() => configure({ level: 81 }));
        assert.throws(() =>
            configure({ level: 49, module }),
        );
    }
});

test("operators reject unimplemented modules even when the tables contain valid equipment", () => {
    for (const entry of [...roster, ...fiveStarRoster]) {
        const { id } = entry;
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
                entry.resolve({ ...base, skillIndex: 0, module: { id: unsupported, level: 1 } }, futureTables),
            /unsupported module/,
        );
    }
});

const skillCases = [
    ...[...roster, ...fiveStarRoster].flatMap(entry => [0, 1].map(skillIndex => ({
        entry, configuration: { ...base, skillIndex, module: null },
    }))),
    ...[0, 1, 2].map(skillIndex => ({ entry: eyja, configuration: { ...base, skillIndex, module: null } })),
    ...[0, 1, 2].map(skillIndex => ({ entry: mud, configuration: { ...base, skillIndex, module: null } })),
    { entry: mel, configuration: { ...base, elite: 1, level: 55, skillLevel: 7, skillIndex: 0, module: null } },
];

test("all supported skills declare their scheduling independently of the native skillType", () => {
    const exceptions = {
        char_180_amgoat: ["MANUAL", "CONTENT", "MANUAL"],
        char_311_mudrok: ["MANUAL", "AUTO", "MANUAL"],
        char_185_frncat: [null, "MANUAL"],
        char_347_jaksel: ["CONTENT", "MANUAL"],
        char_193_frostl: ["CONTENT", "MANUAL"],
        char_140_whitew: ["AUTO", "AUTO"],
        char_237_gravel: ["PASSIVE", "PASSIVE"],
        char_4165_ctrail: ["PASSIVE", "MANUAL"],
        char_337_utage: ["MANUAL", "PASSIVE"],
        char_355_ethan: [null, "MANUAL"],
        char_496_wildmn: ["PASSIVE", "MANUAL"],
        char_367_swllow: ["CONTENT", "MANUAL"],
        char_4166_varkis: ["CONTENT", "MANUAL"],
        char_4169_caledo: ["CONTENT", "MANUAL"],
        char_219_meteo: ["CONTENT", "MANUAL"],
    };
    assert.equal(skillCases.length, 63);
    for (const { entry, configuration } of skillCases) {
        const { id, column } = entry;
        const { skillIndex, skillLevel } = configuration;
        const skillId = tables.characters[id].skills[skillIndex].skillId;
        const record = tables.skills[skillId];
        const altered = { ...record, levels: record.levels.map((level, index) => index === skillLevel - 1
            ? { ...level, skillType: level.skillType === "MANUAL" || level.skillType === 2 ? "AUTO" : "MANUAL" }
            : level) };
        const alteredTables = { ...tables, skills: { ...tables.skills, [skillId]: altered } };
        const expected = exceptions[id] === undefined ? "MANUAL" : exceptions[id][skillIndex];
        const state = battle([card(entry, configuration, alteredTables)]);
        const [handCard] = cards.all(state);
        assert.equal(handCard.unitDefinition.skill.definition.activation?.trigger ?? null, expected, skillId);
        assert.deepEqual(cards.positions(state, handCard.ref), [[column, 0]], id);
    }
});


test("every multi-skill operator uses a skill slot discriminator", () => {
    const cases = skillCases.filter(({ entry }) => entry !== mel);
    assert.equal(cases.length, 62);
    for (const { entry, configuration } of cases) {
        const parameters = entry.resolve(configuration, tables);
        assert.equal(parameters.skill.type, `S${configuration.skillIndex + 1}`, entry.id);
    }
});


const recoveryExceptions = {
    char_185_frncat: ["ACTION", "TIME"],
    char_140_whitew: ["ACTION", "ACTION"],
    char_347_jaksel: ["ACTION", "TIME"],
    char_4166_varkis: ["ACTION", "TIME"],
    char_4169_caledo: ["HIT", "TIME"],
    char_367_swllow: ["TIME", "ACTION"],
    char_219_meteo: ["ACTION", "TIME"],
    char_311_mudrok: ["TIME", "HIT", "TIME"],
    char_4207_branch: ["HIT", "TIME"],
    char_127_estell: ["TIME", "HIT"],
    char_237_gravel: [null, null],
    char_4165_ctrail: [null, "TIME"],
    char_337_utage: ["TIME", null],
    char_355_ethan: [null, "TIME"],
    char_496_wildmn: [null, "TIME"],
};

function expectedRecovery(entry, configuration) {
    const modes = recoveryExceptions[entry.id];
    return modes === undefined ? "TIME" : modes[configuration.skillIndex];
}

function skillId(entry, configuration) {
    return tables.characters[entry.id].skills[configuration.skillIndex].skillId;
}

function replaceLevel(entry, configuration, change) {
    const id = skillId(entry, configuration);
    const record = tables.skills[id];
    return {
        ...tables,
        skills: {
            ...tables.skills,
            [id]: {
                ...record,
                levels: record.levels.map((level, index) =>
                    index === configuration.skillLevel - 1 ? change(level) : level),
            },
        },
    };
}

function assertSp(entry, configuration, source = tables) {
    const id = skillId(entry, configuration);
    const data = source.skills[id].levels[configuration.skillLevel - 1].spData;
    const mode = expectedRecovery(entry, configuration);
    const parameters = entry.resolve(configuration, source);
    const definition = entry.unit.create(parameters).skill.definition;
    const { spCost, initSp, maxChargeTime, increment } = data;
    if (mode === null) {
        assert.equal(definition.sp, null, id);
    } else {
        assert.deepEqual(definition.sp, {
            initial: initSp,
            capacity: spCost * maxChargeTime,
            recovery: mode === "TIME" ? { type: mode } : { type: mode, amount: increment },
            recoverySpeed: { default: mode === "TIME" ? increment : 0, min: 0, max: null },
            recoveryMultiplier: { default: 1, min: 0, max: null },
        }, id);
    }
    if (definition.activation !== null) {
        assert.equal(definition.activation.cost, spCost, id);
        assert.equal(definition.activation.requirement, spCost, id);
    } else if (mode !== null) {
        assert.equal(parameters.skill.cost, spCost, id); // Mousse S1 consumes SP through its attack.
    }
}

test("all 627 supported skill levels use declared recovery modes and selected SP values", () => {
    let levels = 0;
    for (const { entry, configuration } of skillCases) {
        for (let skillLevel = 1; skillLevel <= configuration.skillLevel; skillLevel++) {
            assertSp(entry, { ...configuration, skillLevel });
            levels++;
        }
    }
    assert.equal(levels, 627);
});

test("declared skill SP modes validate raw aliases, reject wrong sources, and preserve numerical inputs", () => {
    const nativeModes = {
        TIME: ["INCREASE_WITH_TIME", 1],
        ACTION: ["INCREASE_WHEN_ATTACK", 2],
        HIT: ["INCREASE_WHEN_TAKEN_DAMAGE", 4],
        NONE: ["NONE", 8],
    };
    const counts = { TIME: 0, ACTION: 0, HIT: 0, NONE: 0 };
    for (const { entry, configuration } of skillCases) {
        const mode = expectedRecovery(entry, configuration);
        const aliases = nativeModes[mode ?? "NONE"];
        counts[mode ?? "NONE"]++;
        for (const spType of aliases) {
            assertSp(entry, configuration, replaceLevel(entry, configuration, level => ({
                ...level, spData: { ...level.spData, spType },
            })));
        }
        for (const spType of [mode === "TIME" ? 2 : 1, "unsupported"]) {
            assert.throws(() => entry.resolve(configuration, replaceLevel(entry, configuration, level => ({
                ...level, spData: { ...level.spData, spType },
            }))), /skill SP recovery/, entry.id);
        }
        if (mode === null) {
            for (const key of ["initSp", "spCost", "maxChargeTime", "increment"]) {
                assert.throws(() => entry.resolve(configuration, replaceLevel(entry, configuration, level => ({
                    ...level, spData: { ...level.spData, [key]: 1 },
                }))), /without SP requires zero SP values/, entry.id);
            }
        } else {
            assertSp(entry, configuration, replaceLevel(entry, configuration, level => ({
                ...level, spData: {
                    ...level.spData, spCost: 17, initSp: 3, maxChargeTime: 2,
                    increment: mode === "TIME" ? 0.5 : 2,
                },
            })));
        }
        const unselected = replaceLevel(entry, { ...configuration, skillLevel: 1 }, level => ({
            ...level, spData: { ...level.spData, spType: "unsupported" },
        }));
        assertSp(entry, configuration, unselected);
    }
    assert.deepEqual(counts, { TIME: 46, ACTION: 7, HIT: 4, NONE: 6 });
});


test("ordinary operator skill parsing rejects unsupported duration types at every supported slot", () => {
    for (const { entry, configuration } of skillCases) {
        for (const durationType of ["AMMO", 1, "unsupported", undefined]) {
            const source = replaceLevel(entry, configuration, level => ({ ...level, durationType }));
            assert.throws(() => entry.resolve(configuration, source), /AMMO duration|duration mode/, entry.id);
        }
        for (const durationType of ["NONE", 0]) {
            const source = replaceLevel(entry, configuration, level => ({ ...level, durationType }));
            assert.deepEqual(entry.resolve(configuration, source), entry.resolve(configuration, tables), entry.id);
        }
    }
});


test("ordinary skill construction does not consume the native prefabId", () => {
    for (const { entry, configuration } of skillCases) {
        const expected = entry.resolve(configuration, tables);
        for (const prefabId of ["unrelated-prefab", null, undefined]) {
            const source = replaceLevel(entry, configuration, level => ({ ...level, prefabId }));
            assert.deepEqual(entry.resolve(configuration, source), expected, entry.id);
        }
    }
});
