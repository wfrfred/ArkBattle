// Contract: [Content](../../../../../docs/content/operators/guard/soloblade/utage.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/soloblade/utage/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/soloblade/utage/unit.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as targeting from "../../../../../dist/core/battle/targeting/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target as addTarget } from "../../../../helpers/scenario.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { attribute } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";

const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_utage", level: 1 };
const build = (configuration = {}) => resolve({ ...base, ...configuration }, tables);
const setup = (configuration = {}) => placeOperator(
    battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), create(build(configuration)), [1, 0],
);
function target(state, side = "ENEMY") {
    return addTarget(state, [2, 0], {
        side: { value: side }, profession: { base: "TRAP", sub: null, extra: [] },
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] },
        blockable: { volume: 1, restrictions: [] },
    });
}
const hp = (state, host) => host.get(state).vitality.health.hp;
const hit = (state, target, power, type = "TRUE", source = null) => damage(state, { attackHit: null, source, target, parameters: parameters(power, type) });
function tickEffects(state, through) {
    for (let tick = state.tick + 1; tick <= through; tick++) state = effects.advance({ ...state, tick });
    return state;
}

test("Soloblade trait heals during damage output even when the target subsequently blocks, and excludes friendly targets", () => {
    const { state: initial, ref: host } = setup();
    const full = hp(initial, host);
    let state = hit(initial, host, 500).state;
    assert.equal(targeting.healing(host.get(state))(state)(host.get(state)), false);
    const enemy = target(state);
    const shielded = effects.install(enemy.state, enemy.ref, blockOnce(), effectInitial);
    const blocked = hit(shielded.state, enemy.ref, 100, "PHYSICAL", host);
    assert.equal(blocked.value.received.reason, "BLOCKED");
    assert.equal(hp(blocked.state, enemy.ref), 10000);
    assert.equal(hp(blocked.state, host), full - 500 + 70);
    const ally = target(blocked.state, "ALLY");
    state = hit(ally.state, ally.ref, 100, "PHYSICAL", host).state;
    assert.equal(hp(state, host), full - 500 + 70);
});

test("SBL-X shelter activates only below its health threshold and ends on recovery", () => {
    const { state: initial, ref: host } = setup({ module: moduleX });
    const full = hp(initial, host);
    let state = hit(initial, host, full / 2).state;
    state = tickEffects(state, 1);
    const wounded = hit(state, host, 100, "ARTS");
    assert.equal(wounded.value.application.hpLoss, 100);
    state = tickEffects(wounded.state, 2);
    assert.equal(hit(state, host, 100, "ARTS").value.application.hpLoss, 75);
    state = vitality.increaseHp(state, host, 200).state;
    state = tickEffects(state, 3);
    assert.equal(hit(state, host, 100, "ARTS").value.application.hpLoss, 100);
});
