// Contract: [operator configuration](../../../../../docs/architecture/data.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/operator.js";
import { resolve } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/parameters.js";

const base = { elite: 0, level: 1, skillIndex: 0, skillLevel: 1, potential: 1, trust: 0, module: null };
const max = { ...base, elite: 2, level: 90, skillLevel: 10, potential: 6, trust: 100 };
const moduleX = "uniequip_002_amgoat";
const moduleY = "uniequip_003_amgoat";

test("Eyjafjalla resolves skill unlocks, Ignition charges and mastery from her own tables", () => {
    const recruit = resolve(base, tables);
    assert.equal(recruit.attributes.attack, 292);
    assert.equal(recruit.flameBreath, null);
    assert.equal(recruit.wildFire, null);
    assert.equal(recruit.skill.firstAttackSpeed, 30);
    assert.throws(() => resolve({ ...base, skillIndex: 1 }, tables), /locked/);
    assert.throws(() => resolve({ ...base, elite: 1, skillIndex: 2 }, tables), /locked/);
    assert.throws(() => resolve({ ...base, elite: 1, skillLevel: 8 }, tables), /higher elite/);
    const levels = [1, 4, 7, 8, 10].map(skillLevel =>
        resolve({ ...max, skillLevel, skillIndex: 1 }, tables).skill);
    assert.deepEqual(levels.map(skill => [skill.cost, skill.sp.capacity]), [[7, 7], [7, 14], [6, 12], [6, 18], [5, 15]]);
    const eruption = resolve({ ...max, skillIndex: 2 }, tables).skill;
    assert.equal(eruption.maxTargets, 6);
    assert.equal(eruption.durationTicks, 450);
    assert.equal(eruption.range.length, tables.ranges["x-3"].grids.length);
});

test("module upgrades use the selected talent slot and retain the other talent's potential bonus", () => {
    const select = (id, level, changes = {}) => resolve({ ...max, module: { id, level }, ...changes }, tables);
    const x1 = select(moduleX, 1);
    assert.equal(x1.penetration, 10);
    assert.deepEqual(x1.flameBreath, { roster: false, attackBonus: 0.16 });
    const x2 = select(moduleX, 2, { potential: 1 });
    assert.deepEqual(x2.flameBreath, { roster: true, attackBonus: 0.18 });
    const x3 = select(moduleX, 3);
    assert.equal(x3.attributes.attack, 645 + 90 + 27 + 65);
    assert.deepEqual([x3.flameBreath.attackBonus, x3.wildFire.spMin, x3.wildFire.spMax], [0.24, 10, 20]);
    const y2 = select(moduleY, 2, { potential: 1 });
    const y3 = select(moduleY, 3);
    assert.equal(y2.eliteHitSp, 1);
    assert.equal(y2.wildFire.maximizeOnElite, true);
    assert.deepEqual([y2.wildFire.spMin, y2.wildFire.spMax], [7, 16]);
    assert.deepEqual([y3.wildFire.attackSpeedMin, y3.wildFire.attackSpeedMax], [6, 16]);
    assert.deepEqual(y3.flameBreath, { roster: false, attackBonus: 0.16 });
    assert.throws(() => select(moduleY, 1, { level: 59 }), /higher elite phase or level/);
    assert.throws(() => select(moduleX, 3, { trust: 99 }), /more trust/);
    assert.throws(() => select("uniequip_002_mudrok", 1), /unsupported Eyjafjalla module/);
});

test("Eyjafjalla binds behavior by skill ID independently of prefab metadata", () => {
    const changed = structuredClone(tables);
    const selected = changed.skills.skchr_amgoat_1.levels[0];
    selected.prefabId = "different_prefab";
    assert.deepEqual(resolve(base, changed), resolve(base, tables));

    const id = "unknown_eyjafjalla_skill";
    changed.characters.char_180_amgoat.skills[0].skillId = id;
    changed.skills[id] = { ...changed.skills.skchr_amgoat_1, skillId: id };
    assert.throws(() => resolve(base, changed), /unsupported Eyjafjalla skill/);
});

test("Eyjafjalla requires numeric skill blackboard values", () => {
    const key = "amgoat_s_1[a].attack_speed";
    const changed = structuredClone(tables);
    const selected = changed.skills.skchr_amgoat_1.levels[0];
    const entry = selected.blackboard.find(item => item.key === key);
    entry.valueStr = "unexpected";
    assert.throws(() => resolve(base, changed), /expected numeric blackboard value/);
    selected.blackboard = selected.blackboard.filter(item => item.key !== key);
    assert.throws(() => resolve(base, changed), /expected numeric blackboard value/);
});
