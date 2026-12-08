// Contract: [Content](../../../../../docs/architecture/content.md), [Vitality](../../../../../docs/architecture/vitality.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { step, isContentEvent } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import { setSpeedRange } from "../../../../../dist/core/unit/capability/action/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/centurion/specter/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/centurion/specter/unit.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { spawn } from "../../../../helpers/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, chargeAndActivate, advanceTo, advanceUntil, near } from "../../../../helpers/scenario.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { attribute, vitality as health } from "../../../../helpers/attribute.js";

const profile = { elite: 2, level: 70, trust: 100, potential: 1, skillIndex: 1, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_ghost", level: 3 };
const build = (overrides = {}) => resolve({ ...profile, ...overrides }, tables);
function setup(overrides = {}) {
    const p = build(overrides);
    const host = placeOperator(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), create(p), [3, 0]);
    return { ...host, p };
}

test("Specter S2 keeps HP above zero across repeated lethal damage/LOSS, then stuns and permits death", () => {
    const { state: initial, ref: host, p } = setup();
    const hp = p.attributes.maxHp * 1.1;
    near(host.get(initial).vitality.health.hp, hp);
    let state = chargeAndActivate(initial, host, 100).state;
    near(resolveAttack(state, host.get(state)), p.attributes.attack * 2.6);
    const hit = nature => damage(state, { source: null, target: host, nature, parameters: parameters(hp * 3, "TRUE") }).state;
    state = hit("DAMAGE");
    assert.equal(host.get(state).vitality.health.hp, 1);
    state = hit("LOSS");
    assert.equal(host.get(state).vitality.health.hp, 1);
    state = vitality.advance(state, host);
    near(host.get(state).vitality.health.hp, 1 + hp * 0.02 / 30);
    state = advanceTo(state, p.skill.durationTicks + 1);
    near(resolveAttack(state, host.get(state)), p.attributes.attack);
    const stunned = effects.forHost(state, host).find(effect => effect.definition === stun);
    assert.equal(stunned.resistable, true);
    assert.deepEqual(stunned.expiration, { type: "DURATION", duration: p.skill.stunTicks, remaining: p.skill.stunTicks, rate: [] });
    state = hit("DAMAGE");
    assert.equal(host.get(state), undefined);
});

test("Specter abyssal aura combines with CEN-X and applies to late allies until departure", () => {
    const { state: initial, ref: host } = setup({ skillIndex: 0, module: moduleX });
    const enemy = target(initial, [3.5, 0], { blockable: { volume: 1, restrictions: [] } });
    const other = target(enemy.state, [4, 0]);
    const ally = spawn(other.state, {
        id: "abyssal-ally", hooks: Hooks.empty(), side: { value: "ALLY" }, profession: { base: "TOKEN", sub: null, extra: [] }, tags: { groups: ["abyssal"], filters: [] },
        vitality: health(1000), offense: { attack: attribute(100) },
    }, [5, 0]);
    let state = blocking.acquire(ally.state, host, enemy.ref);
    const hit = (source, target, nature = "DAMAGE") => damage(state, { source, target, nature, parameters: parameters(100, "PHYSICAL") }).state;
    state = hit(host, enemy.ref);
    near(enemy.ref.get(state).vitality.health.hp, 10000 - 115.5);
    state = hit(ally.ref, other.ref);
    near(other.ref.get(state).vitality.health.hp, 10000 - 105);
    state = hit(ally.ref, other.ref, "LOSS");
    near(other.ref.get(state).vitality.health.hp, 10000 - 205);
    const aura = effects.ref(effects.forHost(state, host).find(effect => effect.definition.id === "specter/abyssal-experience"));
    state = effects.setEnabled(state, aura, false);
    state = hit(ally.ref, other.ref);
    near(other.ref.get(state).vitality.health.hp, 10000 - 305);
    state = effects.setEnabled(state, aura, true);
    state = hit(ally.ref, other.ref);
    near(other.ref.get(state).vitality.health.hp, 10000 - 410);
    state = remove(state, host, { reason: "RETREAT" });
    state = hit(ally.ref, other.ref);
    near(other.ref.get(state).vitality.health.hp, 10000 - 510);
});
test("Specter's potential changes recovery per maximum HP and X2 introduces the abyssal talent", () => {
    assert.equal(build({ elite: 0, level: 45, skillIndex: 0, skillLevel: 4 }).maxHpBonus, 0);
    assert.equal(build({ elite: 1, level: 60, skillLevel: 7 }).recoveryRatio, 0);
    const potential = build({ potential: 5 });
    assert.equal(potential.maxHpBonus, 0.12);
    assert.equal(potential.recoveryRatio, 0.025);
    assert.equal(build({ module: { ...moduleX, level: 2 } }).abyssalDamageScale, 1.03);
});

test("Specter S1 improves the real shared attack at her authored release frame", () => {
    const host = setup({ skillIndex: 0 });
    const victim = target(host.state, [4, 0]);
    let state = chargeAndActivate(victim.state, host.ref, 100).state;
    state = update(state, host.ref, setSpeedRange({ min: 120, max: 120 }));
    state = step(state, []);
    const started = state.events.find(e => isContentEvent(e, attackStarted));
    state = advanceUntil(state, current => current.events.some(e => e.type === "ACTION_RELEASED"), 20);
    assert.equal(state.events.find(e => e.type === "ACTION_RELEASED").tick - started.tick, 13);
    near(victim.ref.get(state).vitality.health.hp, 10000 - host.p.attributes.attack * 2);
});
