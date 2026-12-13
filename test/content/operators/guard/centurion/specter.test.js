// Contract: [Specter](../../../../../docs/content/operators/guard/centurion/specter.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/centurion/specter/parameters.js";
import * as specter from "../../../../../dist/content/operators/guard/centurion/specter/unit.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { spawn } from "../../../../helpers/unit.js";
import { deployOperator, target, chargeAndActivate, advanceTo, near } from "../../../../helpers/scenario.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { attribute, vitality as health } from "../../../../helpers/attribute.js";

const profile = { elite: 2, level: 70, trust: 100, potential: 1, skillIndex: 1, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_ghost", level: 3 };
const build = (overrides = {}) => resolve({ ...profile, ...overrides }, tables);
function setup(overrides = {}) {
    const p = build(overrides);
    const host = deployOperator(specter, p, [3, 0], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite });
    return { ...host, p };
}

test("Specter S2 keeps HP above zero across repeated lethal damage/LOSS, then stuns and permits death", () => {
    const { state: initial, ref: host, p } = setup();
    const hp = p.attributes.maxHp * 1.1;
    near(host.get(initial).vitality.health.hp, hp);
    near(resolveRecoverySpeed(initial, host.get(initial)), hp * 0.02);
    const attack = resolveAttack(initial, host.get(initial));
    let state = chargeAndActivate(initial, host, 100).state;
    near(resolveAttack(state, host.get(state)), attack * 2.6);
    const hit = nature => damage(state, { attackHit: null, source: null, target: host, nature, parameters: parameters(hp * 3, "TRUE") }).state;
    state = hit("DAMAGE");
    assert.equal(host.get(state).vitality.health.hp, 1);
    state = hit("LOSS");
    assert.equal(host.get(state).vitality.health.hp, 1);
    state = advanceTo(state, p.skill.durationTicks + 1);
    near(resolveAttack(state, host.get(state)), attack);
    const stunned = effects.forHost(state, host).find(effect => effect.definition === stun);
    assert.ok(stunned && stunned.lifecycle === "ACTIVE");
    state = hit("DAMAGE");
    assert.equal(host.get(state), undefined);
});

test("Specter's abyssal aura increases a late ally's damage until Specter leaves", () => {
    const { state: initial, ref: host } = setup({ skillIndex: 0, module: moduleX });
    const enemy = target(initial, [4, 0]);
    const ally = spawn(enemy.state, {
        id: "abyssal-ally", hooks: Hooks.empty(), side: { value: "ALLY" }, tags: { groups: ["abyssal"], filters: [] },
        vitality: health(1000), offense: { attack: attribute(100) },
    }, [5, 0]);
    const hit = (state, nature = "DAMAGE") => damage(state, { attackHit: null,
        source: ally.ref, target: enemy.ref, nature, parameters: parameters(100, "PHYSICAL"),
    }).value.application.hpLoss;
    near(hit(ally.state), 105);
    near(hit(ally.state, "LOSS"), 100);
    const state = remove(ally.state, host, { reason: "RETREAT" });
    near(hit(state), 100);
});
