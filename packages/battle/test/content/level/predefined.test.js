// Contract: [Level](../../../../../docs/architecture/level.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parsePredefined } from "../../../dist/content/level/predefined.js";
import { parseBattlefieldMap } from "../../../dist/content/level/map.js";
import { initialize } from "../../../dist/core/battle/index.js";
import { at as occupancyAt } from "../../../dist/core/battlefield/occupancy.js";
import { add, all, initialize as initializeUnit } from "../../../dist/core/unit/index.js";
import { hasTargetable } from "../../../dist/core/unit/capability/targetable/capability.js";
import { inCategories } from "../../../dist/core/battle/targeting/index.js";
import { emptyDeployment } from "../../helpers/battle.js";

const fixture = (name) => JSON.parse(readFileSync(
    new URL(`../../fixtures/arknights/${name}.json`, import.meta.url), "utf8",
));

function predefined(raw, key) {
    const instance = raw.predefines.tokenInsts.find(({ inst }) => inst.characterKey === key);
    const character = fixture(`character_${key}`);
    const skillId = character.skills[instance.skillIndex].skillId;
    const skill = fixture(`skill_${skillId}`);
    const tables = { characters: { [key]: character }, skills: { [skillId]: skill } };

    return { instance, character, skill, tables };
}

test("real hidden devices preserve placement, static classification and target category", () => {
    const raw = fixture("level_act1autochess_m02");
    const { instance, tables } = predefined(raw, "trap_1105_accrate");
    const crateCreation = parsePredefined({ ...instance, skinId: "another-skin", showSpIllust: true }, tables);
    assert.throws(() => parsePredefined({ ...instance, uniEquipIds: ["module"] }, tables), /customization/);
    const platformData = predefined(raw, "trap_1106_achplat");
    const platformCreation = parsePredefined(platformData.instance, platformData.tables);
    assert.equal(instance.hidden, true);
    assert.equal(instance.alias, "trap_1105_accrate#001");
    assert.equal(platformData.instance.hidden, true);
    assert.equal(platformData.instance.alias, "trap_1106_achplat#001");
    assert.equal(crateCreation.type, "UNIT");
    assert.equal(platformCreation.type, "UNIT");
    const map = parseBattlefieldMap(raw.mapData, { mire: null, deepsea: null, tileDeploymentPrefabs: [],
        consumeTileBlackboard: (_context, entry) => ["isValidHand", "previewNotAlloed"].includes(entry.key),
    });
    let battle = initialize({
        map, initialUnits: [], initialEffects: [],
        lifePoints: { balance: raw.options.maxLifePoint, temporary: 0 },
        schedule: { waves: [], branches: {} }, moveMultiplier: 1, pushMultiplier: 0.5,
        deployments: [{ id: "player", ...emptyDeployment, initialCards: [], initialUnits: [], initialEffects: [] }],
        rngState: 123,
    });
    const initializedCrate = initializeUnit(battle, crateCreation.unit);
    battle = add(initializedCrate.state, initializedCrate.value);
    const [crate] = battle.battlefield.units.values();
    assert.deepEqual(crate.position, [4, 12]);
    assert.deepEqual(crate.occupancy.tile, [4, 12]);
    assert.equal(occupancyAt(battle.battlefield, [4, 12]).occupant, crate.ref);
    assert.deepEqual(crate.definition.side, { value: "ALLY" });
    assert.deepEqual(crate.definition.profession, { base: "TRAP", sub: null, extra: [] });
    assert.deepEqual(crate.definition.tags, { groups: [], filters: [] });
    assert.equal(crate.targetable.category, "OBSTACLE");
    const initializedPlatform = initializeUnit(battle, platformCreation.unit);
    battle = add(initializedPlatform.state, initializedPlatform.value);
    const platform = [...battle.battlefield.units.values()]
        .find(unit => unit.definition.id === "trap_1106_achplat");
    assert.deepEqual(platform.definition.side, { value: "ALLY" });
    assert.deepEqual(platform.definition.profession, { base: "TRAP", sub: null, extra: [] });
    assert.deepEqual(platform.definition.tags, { groups: [], filters: ["SANDBOX_FACTORY"] });
    assert.equal(platform.targetable.category, "DEVICE");
    assert.equal(platform.definition.vitality.maxHp.default, 100);
    assert.equal(platform.definition.vitality.recoverySpeed.default, 0);
    assert.equal(platform.definition.targetable.taunt.default, -1);
    const candidates = all(battle).filter(hasTargetable);
    assert.deepEqual(Array.from(candidates.filter(inCategories(["DEFAULT"]))), []);
    assert.deepEqual(Array.from(candidates.filter(inCategories(["DEFAULT", "DEVICE"])), unit => unit.ref.id), [platform.ref.id]);

    const modifiedCharacter = platformData.character;
    modifiedCharacter.mainPower = { nationId: "laterano", groupId: null, teamId: null };
    modifiedCharacter.subPower = [{ nationId: "kazimierz", groupId: null, teamId: null }];
    for (const frame of modifiedCharacter.phases[0].attributesKeyFrames) {
        frame.data.maxHp = 200;
        frame.data.hpRecoveryPerSec = 5;
        frame.data.tauntLevel = 0;
    }
    const modifiedPlatform = parsePredefined(platformData.instance, platformData.tables).unit;
    assert.deepEqual(modifiedPlatform.definition.side, { value: "ALLY" });
    assert.deepEqual(modifiedPlatform.definition.profession, { base: "TRAP", sub: null, extra: [] });
    assert.deepEqual(modifiedPlatform.definition.tags, { groups: ["laterano", "kazimierz"], filters: ["SANDBOX_FACTORY"] });
    assert.equal(modifiedPlatform.definition.targetable.category, "DEVICE");
    assert.equal(modifiedPlatform.definition.vitality.maxHp.default, 200);
    assert.equal(modifiedPlatform.definition.vitality.recoverySpeed.default, 5);
    assert.equal(modifiedPlatform.definition.targetable.taunt.default, 0);
});

test("real controller and skill data supply shared terrain parameters and independent effect inputs", () => {
    for (const [name, key, terrain, controllerId, parameters] of [
        ["level_act2autochess_m02", "trap_098_mire", "MIRE", "terrain/mire/controller", {
            stackIntervalTicks: 30, massThreshold: 3, attackSpeedPerStack: -0.05,
            moveSpeedRatioPerStack: -0.05, maxStacks: 10,
        }],
        ["level_act2autochess_m04", "trap_042_tidectrl", "DEEPSEA", "terrain/deepsea/controller", {
            damage: 40, attackSpeedModifier: -0.6, moveSpeedMultiplier: 0.6,
        }],
    ]) {
        const { instance, tables } = predefined(fixture(name), key);
        const creation = parsePredefined(instance, tables);
        assert.equal(creation.type, terrain);
        assert.equal(creation.effect.definition.id, controllerId);
        assert.deepEqual(creation.effect.expiration, { type: "INFINITE" });
        assert.equal(creation.effect.enabled, true);
        assert.deepEqual(creation.parameters, parameters);
    }
});

test("fixed predefined devices require bound skills with empty blackboards", () => {
    for (const key of ["trap_1105_accrate", "trap_1106_achplat"]) {
        const { instance, character, skill, tables } = predefined(fixture("level_act1autochess_m02"), key);
        const level = skill.levels[0];
        const numeric = [{ key: "value", value: 1, valueStr: null }];
        for (const blackboard of [numeric, {}, null, [null]]) {
            level.blackboard = blackboard;
            assert.throws(() => parsePredefined(instance, tables), /blackboard/);
        }
        level.blackboard = [];
        for (const overrideSkillBlackboard of [numeric, {}, [null]]) {
            assert.throws(() => parsePredefined({ ...instance, overrideSkillBlackboard }, tables), /blackboard/);
        }
        for (const overrideSkillBlackboard of [null, undefined, []]) {
            assert.equal(parsePredefined({ ...instance, overrideSkillBlackboard, mainSkillLvl: 9 }, tables).type, "UNIT");
        }

        const slot = character.skills[instance.skillIndex];
        const skillId = slot.skillId;
        const prefabId = level.prefabId;
        slot.skillId = "unexpected";
        assert.throws(() => parsePredefined(instance, tables), /skill selection/);
        slot.skillId = skillId;
        skill.skillId = "unexpected";
        assert.throws(() => parsePredefined(instance, tables), /skill record/);
        skill.skillId = skillId;
        level.prefabId = "unexpected";
        slot.overridePrefabKey = null;
        assert.throws(() => parsePredefined(instance, tables), /skill prefab/);
        if (prefabId !== null) {
            slot.overridePrefabKey = prefabId;
            assert.equal(parsePredefined(instance, tables).type, "UNIT");
        }
        slot.overridePrefabKey = prefabId ?? "";
        level.prefabId = prefabId;
        assert.equal(parsePredefined(instance, tables).type, "UNIT");
        slot.overrideTokenKey = "unexpected";
        assert.throws(() => parsePredefined(instance, tables), /skill selection/);
    }
});

test("predefined skill blackboard overrides supply the effective terrain parameters", () => {
    const raw = fixture("level_act2autochess_m04");
    const { instance, tables } = predefined(raw, "trap_042_tidectrl");
    instance.mainSkillLvl = 2;
    assert.deepEqual(parsePredefined(instance, tables).parameters, {
        damage: 0, attackSpeedModifier: 0, moveSpeedMultiplier: 1,
    });
    instance.overrideSkillBlackboard = [
        { key: "SEA_DROWN[ENEMY].DAMAGE", value: 90, valueStr: null },
        { key: "Sea_Drown[Enemy].Attack_Speed", value: -0.25, valueStr: null },
        { key: "sea_drown[enemy].move_speed", value: 0.75, valueStr: null },
    ];
    assert.deepEqual(parsePredefined(instance, tables).parameters, {
        damage: 90, attackSpeedModifier: -0.25, moveSpeedMultiplier: 0.75,
    });
    assert.throws(() => parsePredefined({
        ...instance,
        overrideSkillBlackboard: [{ key: "skill_max_trigger_time", value: 2, valueStr: null }],
    }, tables), /single controller activation/);
});
