// Contract: [content](../../../docs/architecture/content.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { record } from "../../../dist/data/json.js";
import { loadTables } from "../../../dist/data/load.js";
import { parseGroupTags } from "../../../dist/content/common/tags.js";
import { create as createMudrock, createCard as createMudrockCard } from "../../../dist/content/operators/defender/juggernaut/mudrock/unit.js";
import { resolve as resolveMelantha } from "../../../dist/content/operators/guard/dreadnought/melantha/parameters.js";
import { resolve as resolveMudrock } from "../../../dist/content/operators/defender/juggernaut/mudrock/parameters.js";
import { resolveAttributes } from "../../../dist/content/operators/common/parameters/attributes.js";
import { selectTrust } from "../../../dist/content/operators/common/parameters/trust.js";
import { selectRange } from "../../../dist/content/operators/common/parameters/range.js";
import { selectModule } from "../../../dist/content/operators/common/parameters/module.js";
import { selectSkill, resolveSp } from "../../../dist/content/operators/common/parameters/skill.js";
import { resolveTalents } from "../../../dist/content/operators/common/parameters/talent.js";
import { resolveTrait } from "../../../dist/content/operators/common/parameters/trait.js";
import { tables } from "../../helpers/operator.js";
import * as jackie from "../../../dist/content/operators/guard/fighter/jackie/parameters.js";
import * as jackieUnit from "../../../dist/content/operators/guard/fighter/jackie/unit.js";
import * as gravel from "../../../dist/content/operators/specialist/executor/gravel/parameters.js";
import * as gravelUnit from "../../../dist/content/operators/specialist/executor/gravel/unit.js";

const mudrock = "char_311_mudrok";
const melantha = "char_208_melan";
const moduleX = "uniequip_002_mudrok";
const moduleY = "uniequip_003_mudrok";
const base = { module: null, elite: 2, level: 90, potential: 1, skillIndex: 1, skillLevel: 7, trust: 0 };

function select(id = mudrock, configuration = base, source = tables) {
    const character = record(source.characters[id], "operator character record");
    const trustFrame = selectTrust(source.favor, configuration.trust);
    const stage = selectModule(id, source, configuration, trustFrame);

    return {
        attributes: resolveAttributes(character, configuration, trustFrame, stage?.attributes ?? null),
        range: selectRange(character, source.ranges, configuration.elite),
        skill: selectSkill(character, source, configuration),
        talents: resolveTalents(character, configuration, stage, "OPERATOR"),
        moduleTrait: resolveTrait(null, configuration, stage),
    };
}

const blackboard = entries => Object.fromEntries(entries.map(entry => [entry.key, entry.value]));
const talent = (selected, key) => blackboard(selected.talents.find(talent => talent.key === key).blackboard);

test("operator selection uses table identity, group tags and canonical ranges", () => {
    const selected = select();
    const resolved = resolveMudrock(base, tables);
    assert.equal(createMudrock(resolved).id, mudrock);
    const card = createMudrockCard(resolved);
    assert.equal(card.dp.parameters.cost, 36);
    assert.equal(card.supply.cooldown, 2100);
    assert.deepEqual(resolved.groupTags, ["rhodes"]);
    assert.equal(selected.attributes.maxHp, 3928);
    assert.equal(selected.attributes.attack, 882);
    assert.equal(selected.attributes.recoverySpeed, 0);
    assert.deepEqual(selected.range, [[0, 0], [1, 0]]);
    assert.equal(selected.skill.id, "skchr_mudrok_2");
    assert.equal(selected.skill.level.cost, 5);
    assert.equal(blackboard(selected.skill.level.blackboard).atk_scale, 2.1);
    assert.equal(selected.skill.level.range.length, tables.ranges["x-4"].grids.length);
    const character = {
        ...tables.characters[melantha],
        nationId: "laterano", groupId: "abyssal", teamId: "followers",
        subPower: [
            ...tables.characters[melantha].subPower,
            tables.characters[melantha].mainPower,
        ],
    };
    assert.deepEqual(parseGroupTags(character), ["rhodes", "reserve4", "victoria"]);
});

test("operator tables retain native fields and default content ignores unselected variants", () => {
    const character = structuredClone(tables.characters[mudrock]);
    character.appellation = "Mudrock";
    const candidates = character.talents[0].candidates;
    const modeTalent = structuredClone(candidates.at(-1));
    modeTalent.validModeIndices = [1];
    modeTalent.unlockCondition.level = 90;
    modeTalent.blackboard.find(entry => entry.key === "hp_ratio").value = 0.5;
    candidates.push(modeTalent);

    const xBattle = structuredClone(tables.battleEquipment[moduleX]);
    const parts = xBattle.phases[2].parts;
    const modeTrait = structuredClone(parts[0]);
    modeTrait.validInGameTag = "roguelike";
    modeTrait.overrideTraitDataBundle.candidates[0].blackboard[0].value = 0.5;
    parts.push(modeTrait);
    const skill = structuredClone(tables.skills.skchr_mudrok_2);
    skill.levels.at(-1).durationType = "AMMO";
    skill.levels.at(-1).duration = -1;
    const charEquip = { [mudrock]: [moduleX, moduleY] };
    const source = {
        ...tables,
        characters: { ...tables.characters, [mudrock]: character },
        skills: { ...tables.skills, [skill.skillId]: skill },
        equipment: { ...tables.equipment, charEquip },
        battleEquipment: {
            ...tables.battleEquipment,
            [moduleX]: xBattle,
            [moduleY]: { ...tables.battleEquipment[moduleY], phases: null },
        },
    };

    assert.equal(source.characters[mudrock].appellation, "Mudrock");
    assert.deepEqual(source.characters[mudrock].talents[0].candidates.at(-1), modeTalent);
    assert.equal(source.skills[skill.skillId].levels.at(-1).durationType, "AMMO");
    assert.deepEqual(source.equipment.charEquip, charEquip);
    assert.deepEqual(source.battleEquipment[moduleX].phases[2].parts.at(-1), modeTrait);
    assert.equal(source.battleEquipment[moduleY].phases, null);

    const configuration = { ...base, potential: 6, trust: 100 };
    assert.equal(resolveMudrock(configuration, source).shield.healRatio, 0.22);
    const withModule = resolveMudrock({ ...configuration, module: { id: moduleX, level: 3 } }, source);
    assert.equal(withModule.shield.healRatio, 0.25);
    assert.equal(withModule.blockedDamageScale, 0.85);

    const ammoConfiguration = { ...configuration, skillLevel: 10 };
    assert.throws(() => select(mudrock, ammoConfiguration, source), /does not support AMMO/);
    assert.throws(() => resolveMudrock(ammoConfiguration, source), /does not support AMMO/);
});

test("phase interpolation rounds integer fields and preserves floating attributes", () => {
    const interpolated = select(mudrock, { ...base, elite: 1, level: 2 });
    assert.equal(interpolated.attributes.attack, 517);
    assert.equal(interpolated.attributes.baseAttackTime, 1.6);
    assert.equal(interpolated.attributes.cost, 34);
    assert.throws(() => select(mudrock, { ...base, elite: 1, level: 81 }), /phase maximum/);
});

test("UI potential maps to cumulative raw ranks and selects the unlocked talent candidate", () => {
    const one = select();
    const four = select(mudrock, { ...base, potential: 4 });
    const six = select(mudrock, { ...base, potential: 6 });
    assert.equal(four.attributes.defense, 631);
    assert.equal(six.attributes.cost, 34);
    assert.equal(six.attributes.redeployTime, 66);
    assert.equal(talent(one, "1").hp_ratio, 0.2);
    assert.equal(talent(six, "1").hp_ratio, 0.22);
    const eliteOne = select(mudrock, { ...base, elite: 1, level: 80, potential: 6 });
    assert.equal(talent(eliteOne, "1").max_times, 2);
    assert.deepEqual(eliteOne.talents.map(talent => talent.key), ["1"]);
    assert.throws(() => select(mudrock, { ...base, potential: 7 }), /configuration is outside/);
});

test("trust rounds its increment separately and saturates at 100 percent", () => {
    assert.deepEqual(selectTrust(tables.favor, 49), {
        battlePhase: 24, favorPoint: 2637,
    });
    const values = [0, 49, 100, 200].map(trust => select(mudrock, { ...base, trust }).attributes);
    assert.deepEqual(values.map(attributes => attributes.maxHp), [3928, 4168, 4428, 4428]);
    assert.equal(values[1].defense, 631);
    assert.deepEqual(values[2], values[3]);
    assert.throws(() => selectTrust(tables.favor, 201), /supported range/);
    const interpolated = select(melantha, {
        module: null, elite: 1, level: 28, potential: 1, skillIndex: 0, skillLevel: 7, trust: 10,
    });
    assert.equal(interpolated.attributes.attack, 666);
});

test("selected skills enforce unlocks, mastery gates and matching data", () => {
    assert.throws(() => select(mudrock, { ...base, elite: 0, level: 50, skillLevel: 1 }), /skill is locked/);
    assert.throws(() => select(mudrock, { ...base, elite: 1, level: 80, skillLevel: 8 }), /higher elite/);
    const mastery = select(mudrock, { ...base, skillLevel: 10 });
    assert.equal(mastery.skill.level.cost, 4);
    assert.equal(blackboard(mastery.skill.level.blackboard).atk_scale, 2.7);
    const wrongSkill = {
        ...tables,
        skills: { ...tables.skills, skchr_mudrok_2: tables.skills["skcom_atk_up[1]"] },
    };
    assert.throws(() => select(mudrock, base, wrongSkill), /does not match/);
});

test("operator content validates supported skill identity, not merely the selected slot and numeric shape", () => {
    const mudrockCharacter = structuredClone(tables.characters[mudrock]);
    const replacement = { ...tables.skills.skchr_mudrok_2, skillId: "replacement_mudrock_skill" };
    mudrockCharacter.skills[1].skillId = replacement.skillId;
    const mudrockSource = {
        ...tables,
        characters: { ...tables.characters, [mudrock]: mudrockCharacter },
        skills: { ...tables.skills, [replacement.skillId]: replacement },
    };
    assert.equal(select(mudrock, base, mudrockSource).skill.id, replacement.skillId);
    assert.throws(() => resolveMudrock(base, mudrockSource), /unsupported Mudrock skill/);

    const configuration = { ...base, elite: 1, level: 55, skillIndex: 0 };
    const melanthaCharacter = structuredClone(tables.characters[melantha]);
    const otherAttackSkill = { ...tables.skills["skcom_atk_up[1]"], skillId: "skcom_atk_up[2]" };
    melanthaCharacter.skills[0].skillId = otherAttackSkill.skillId;
    const melanthaSource = {
        ...tables,
        characters: { ...tables.characters, [melantha]: melanthaCharacter },
        skills: { ...tables.skills, [otherAttackSkill.skillId]: otherAttackSkill },
    };
    assert.equal(select(melantha, configuration, melanthaSource).skill.id, "skcom_atk_up[2]");
    assert.throws(() => resolveMelantha(configuration, melanthaSource), /unsupported Melantha skill/);
});

test("Melantha rejects unlimited duration for her timed skill", () => {
    const configuration = { ...base, elite: 1, level: 55, skillIndex: 0, skillLevel: 7 };
    const source = structuredClone(tables);
    source.skills["skcom_atk_up[1]"].levels[6].duration = -1;
    assert.throws(() => resolveMelantha(configuration, source), /finite duration/);
});

test("consumed skill and talent blackboards require numeric entries", () => {
    const configuration = { ...base, elite: 1, level: 55, skillIndex: 0 };
    for (const [resolve, config, id, key] of [
        [resolveMudrock, base, "skchr_mudrok_2", "atk_scale"],
        [resolveMelantha, configuration, "skcom_atk_up[1]", "atk"],
    ]) {
        for (const invalid of ["string", "missing"]) {
            const skill = structuredClone(tables.skills[id]);
            const entries = skill.levels[config.skillLevel - 1].blackboard;
            const index = entries.findIndex(entry => entry.key === key);
            if (invalid === "string") entries[index].valueStr = "not a number";
            else entries.splice(index, 1);
            const source = { ...tables, skills: { ...tables.skills, [id]: skill } };
            assert.throws(() => resolve(config, source), new RegExp(`numeric blackboard value for ${key}`));
        }
    }

    for (const [resolve, config, id, key] of [
        [resolveMudrock, base, mudrock, "interval"],
        [resolveMelantha, configuration, melantha, "atk"],
    ]) {
        for (const invalid of ["string", "missing"]) {
            const character = structuredClone(tables.characters[id]);
            for (const candidate of character.talents[0].candidates) {
                const entries = candidate.blackboard;
                const index = entries.findIndex(entry => entry.key === key);
                if (invalid === "string") entries[index].valueStr = "not a number";
                else entries.splice(index, 1);
            }
            const source = { ...tables, characters: { ...tables.characters, [id]: character } };
            assert.throws(() => resolve(config, source), new RegExp(`numeric blackboard value for ${key}`));
        }
    }
    assert.equal(resolveMelantha({ ...configuration, elite: 0, level: 40, skillLevel: 1 }, tables).talentBonus, null);
});

test("Mudrock requires the numeric X-module fields only at the stages that use them", () => {
    const configuration = level => ({ ...base, trust: 100, module: { id: moduleX, level } });
    assert.equal(resolveMudrock(base, tables).shield.extraSp, 0);
    assert.equal(resolveMudrock(base, tables).blockedDamageScale, 1);
    assert.deepEqual([1, 2, 3].map(level => resolveMudrock(configuration(level), tables).shield.extraSp), [0, 1, 2]);

    for (const [level, target, key] of [[1, "TRAIT", "damage_scale"], [2, "TALENT", "sp"]]) {
        for (const invalid of ["string", "missing"]) {
            const battle = structuredClone(tables.battleEquipment[moduleX]);
            const part = battle.phases[level - 1].parts.find(part => part.target === target);
            const bundle = target === "TRAIT" ? part.overrideTraitDataBundle : part.addOrOverrideTalentDataBundle;
            for (const candidate of bundle.candidates) {
                const entries = candidate.blackboard;
                const index = entries.findIndex(entry => entry.key === key);
                if (invalid === "string") entries[index].valueStr = "not a number";
                else entries.splice(index, 1);
            }
            const source = { ...tables, battleEquipment: { ...tables.battleEquipment, [moduleX]: battle } };
            assert.throws(() => resolveMudrock(configuration(level), source), new RegExp(`numeric blackboard value for ${key}`));
        }
    }
});

test("same-phase talent upgrades remain separate from static attributes", () => {
    const configuration = { module: null, elite: 1, level: 54, potential: 6, skillIndex: 0, skillLevel: 7, trust: 100 };
    const lower = select(melantha, configuration);
    const maximum = select(melantha, { ...configuration, level: 55 });
    assert.equal(talent(lower, "1").atk, 0.04);
    assert.equal(talent(maximum, "1").atk, 0.08);
    assert.equal(maximum.attributes.attack, 828);
});

test("module stages use their total attributes, trust gates and potential-aware talent replacement", () => {
    const configured = level => ({ ...base, trust: 100, potential: 6, module: { id: moduleX, level } });
    const stages = [1, 2, 3].map(level => select(mudrock, configured(level)));
    assert.deepEqual(stages.map(selected => selected.attributes.maxHp), [4673, 4753, 4828]);
    assert.deepEqual(stages.map(selected => selected.attributes.attack), [937, 952, 962]);
    assert.deepEqual(stages.map(selected => talent(selected, "1").hp_ratio), [0.22, 0.24, 0.25]);
    assert.equal(talent(stages[2], "1").sp, 2);
    assert.equal(stages[2].talents.length, 2);
    assert.deepEqual(blackboard(stages[2].moduleTrait), { damage_scale: 0.85 });
    assert.equal(talent(select(mudrock, { ...configured(3), potential: 1 }), "1").hp_ratio, 0.23);
    assert.throws(() => select(mudrock, { ...configured(1), level: 59 }), /module requires/);
    assert.throws(() => select(mudrock, configured(4)), /module level/);
    assert.throws(() => select(mudrock, { ...configured(2), trust: 49 }), /more trust/);
    assert.equal(selectModule(mudrock, tables, { ...configured(2), trust: 50 }, selectTrust(tables.favor, 50)).level, 2);
    assert.throws(() => select(mudrock, { ...configured(3), trust: 99 }), /more trust/);
    assert.throws(() => selectModule(melantha, tables, configured(1), selectTrust(tables.favor, 100)), /does not match/);
    const y = select(mudrock, { ...base, trust: 100, module: { id: moduleY, level: 3 } });
    assert.deepEqual(blackboard(y.moduleTrait), { atk: 0.08, def: 0.08 });
    assert.equal(y.attributes.attack, 967);
    assert.equal(y.attributes.defense, 732);
    assert.equal(talent(y, "2").damage_resistance, 0.35);
});

test("hidden module talents append by prefab identity without replacing the displayed base slot", async () => {
    const source = await loadTables();
    for (const [id, moduleId, level] of [
        ["char_337_utage", "uniequip_002_utage", 70],
        ["char_496_wildmn", "uniequip_002_wildmn", 80],
    ]) {
        const configuration = { ...base, level, trust: 100 };
        const original = select(id, configuration, source);
        const equipped = select(id, { ...configuration, module: { id: moduleId, level: 3 } }, source);
        assert.deepEqual(equipped.talents.map(talent => talent.key), ["1", "10", "11"]);
        assert.deepEqual(talent(equipped, "1"), talent(original, "1"));
    }
});

test("Shu's actual data-only module preserves the talent identity and string range parameter", async () => {
    const source = await loadTables();
    const id = "char_2025_shu";
    const configuration = { ...base, trust: 100, module: { id: "uniequip_002_shu", level: 3 } };
    const character = record(source.characters[id], "operator character record");
    const stage = selectModule(id, source, configuration, selectTrust(source.favor, configuration.trust));
    const talents = resolveTalents(character, configuration, stage, "OPERATOR");
    assert.deepEqual(talents.map(talent => talent.key), ["1", "2"]);
    assert.deepEqual(talents[0].blackboard.find(entry => entry.key === "born_range_id"), {
        key: "born_range_id", value: 0, valueStr: "0-1",
    });
});

test("unsupported potential formulas are rejected when selected", () => {
    const character = structuredClone(tables.characters[mudrock]);
    character.potentialRanks[0].buff.attributes.attributeModifiers[0].formulaItem = "MULTIPLIER";
    const source = { ...tables, characters: { ...tables.characters, [mudrock]: character } };
    assert.equal(select(mudrock, base, source).attributes.cost, 36);
    assert.throws(() => select(mudrock, { ...base, potential: 2 }, source), /unsupported.*modifier/);
});

function withSkillLevel(source, id, configuration, change, skillLevel = configuration.skillLevel) {
    const skillId = source.characters[id].skills[configuration.skillIndex].skillId;
    const skill = source.skills[skillId];
    return {
        ...source,
        skills: {
            ...source.skills,
            [skillId]: {
                ...skill,
                levels: skill.levels.map((level, index) =>
                    index === skillLevel - 1 ? change(level) : level),
            },
        },
    };
}

test("real rarity boundaries accept unpromoted operators and enforce level and module unlocks", async () => {
    const source = await loadTables();
    for (const [id, maxLevel, module, moduleLevel] of [
        ["char_127_estell", 70, "uniequip_002_estell", 40],
        ["char_140_whitew", 80, "uniequip_002_whitew", 50],
    ]) {
        const selected = { ...base, skillIndex: 0, level: maxLevel, trust: 100 };
        const recruit = { ...selected, elite: 0, level: 1, skillLevel: 1, trust: 0 };
        assert.doesNotThrow(() => select(id, recruit, source));
        assert.doesNotThrow(() => select(id, selected, source));
        assert.throws(() => select(id, { ...selected, level: maxLevel + 1 }, source), /phase maximum/);
        const configured = { ...selected, level: moduleLevel, module: { id: module, level: 1 } };
        assert.doesNotThrow(() => select(id, configured, source));
        assert.throws(() => select(id, { ...configured, level: moduleLevel - 1 }, source), /module requires/);
    }
});

test("selected skill duration mode is validated independently of the operator", () => {
    const choose = source => selectSkill(source.characters[mudrock], source, base);
    for (const durationType of ["NONE", 0]) {
        const source = withSkillLevel(tables, mudrock, base, level => ({ ...level, durationType }));
        assert.deepEqual(choose(source), choose(tables));
    }
    for (const durationType of ["AMMO", 1]) {
        const source = withSkillLevel(tables, mudrock, base, level => ({ ...level, durationType }));
        assert.throws(() => choose(source), /does not support AMMO/);
    }
    for (const durationType of ["unsupported", undefined]) {
        const source = withSkillLevel(tables, mudrock, base, level => ({ ...level, durationType }));
        assert.throws(() => choose(source), /duration mode/);
    }
});

test("shared SP parsing accepts raw aliases and preserves the selected recovery values", async () => {
    const source = await loadTables();
    for (const [id, skillIndex, recovery, aliases, increment] of [
        [mudrock, 0, "TIME", ["INCREASE_WITH_TIME", 1], 0.5],
        [jackie.operatorId, 0, "ACTION", ["INCREASE_WHEN_ATTACK", 2], 2],
        [mudrock, 1, "HIT", ["INCREASE_WHEN_TAKEN_DAMAGE", 4], 2],
        [gravel.operatorId, 0, null, ["NONE", 8], 0],
    ]) {
        const configuration = { ...base, level: id === mudrock ? 90 : 70, skillIndex };
        const chosen = (spMode, spOverrides = {}) => {
            const altered = withSkillLevel(source, id, configuration, level => ({
                ...level, spData: { ...level.spData, spType: spMode, ...spOverrides },
            }));
            return selectSkill(altered.characters[id], altered, configuration).level;
        };
        const numerical = recovery === null ? {} : { spCost: 17, initSp: 3, maxChargeTime: 2, increment };
        for (const raw of aliases) {
            const result = resolveSp(chosen(raw, numerical), recovery);
            if (recovery === null) {
                assert.equal(result, null);
            } else {
                assert.equal(result.initial, 3);
                assert.equal(result.capacity, 34);
                assert.equal(result.recovery.type, recovery);
                if (recovery === "TIME") {
                    assert.equal(result.recoverySpeed.default, 0.5);
                } else {
                    assert.equal(result.recovery.amount, 2);
                }
            }
        }
        for (const raw of [recovery === "TIME" ? 2 : 1, "unsupported"]) {
            assert.throws(() => resolveSp(chosen(raw), recovery), /skill SP recovery/);
        }
        if (recovery === null) {
            for (const key of ["initSp", "spCost", "maxChargeTime", "increment"]) {
                assert.throws(() => resolveSp(chosen(aliases[0], { [key]: 1 }), null), /without SP requires zero SP values/);
            }
        }
    }
    const configuration = { ...base, skillIndex: 0 };
    const unselected = withSkillLevel(source, mudrock, configuration, level => ({
        ...level, spData: { ...level.spData, spType: "unsupported" },
    }), 1);
    const choose = tables => selectSkill(tables.characters[mudrock], tables, configuration).level;
    assert.deepEqual(resolveSp(choose(unselected), "TIME"), resolveSp(choose(source), "TIME"));
});

test("operator skill scheduling follows the declared behavior rather than raw skillType", async () => {
    const source = await loadTables();
    for (const [id, level, resolve, create, trigger] of [
        [mudrock, 90, resolveMudrock, createMudrock, "MANUAL"],
        [jackie.operatorId, 70, jackie.resolve, jackieUnit.create, "CONTENT"],
        [gravel.operatorId, 70, gravel.resolve, gravelUnit.create, "PASSIVE"],
    ]) {
        const configuration = { ...base, level, skillIndex: 0 };
        const altered = withSkillLevel(source, id, configuration, level => ({
            ...level,
            skillType: level.skillType === "MANUAL" || level.skillType === 2 ? "AUTO" : "MANUAL",
        }));
        const unit = create(resolve(configuration, altered));
        assert.equal(unit.skill.definition.activation.trigger, trigger, id);
    }
});
