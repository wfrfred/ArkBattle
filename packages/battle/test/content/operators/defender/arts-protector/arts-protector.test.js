// Contract: [驭法铁卫](../../../../../../../docs/content/operators/defender/arts-protector/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/defender/arts-protector/czerny/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/arts-protector/czerny/unit.js";
import { receiving, cancel } from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { sourceFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { resolveAttack, setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceUntil, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters as hit } from "../../../../helpers/vitality.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { setHook, update } from "../../../../../dist/core/unit/index.js";
import { finish } from "../../../../../dist/core/unit/capability/skill/index.js";

test("AST-X bypasses the source formula, sharing the attack hit only for the additional strike", () => {
    const p = resolve({ elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10,
        module: { id: "uniequip_002_pianst", level: 1 } }, tables);
    const host = placeOperator(battle(), create(p), [1, 1]);
    const victim = target(host.state, [1.2, 1], {
        vitality: vitality(10000, { defense: attribute(p.attributes.attack - 100) }),
        hooks: Hooks.empty().set(receiving, {
            id: "scenario/arts-normal-dodge", priority: 0,
            invoke: (battle, context, pending) => ({
                state: battle,
                value: context.type === "DAMAGE" && context.basis.type === "ARTS" && context.request.attackType === "NORMAL" && context.request.applyWay === "MELEE"
                    ? cancel(pending, "MISS", context.forbidden) : pending,
            }),
        }),
    });
    const hp = (state) => victim.ref.get(state).vitality.health.hp;
    let state = advanceUntil(victim.state, current => hp(current) < 10000, 70);
    near(hp(state), 9900);
    state = update(state, host.ref, setHook(sourceFormula, {
        id: "scenario/double-attack-power", priority: 0,
        invoke: (battle, _context, parameters) => ({
            state: battle,
            value: { ...parameters, attack: { ...parameters.attack, power: parameters.attack.power * 2 } },
        }),
    }));
    const started = chargeAndActivate(state, host.ref, p.skill.sp.cost.default);
    const attack = resolveAttack(started.state, host.ref.get(started.state));
    state = advanceUntil(started.state, current => hp(current) < 9900, 70);
    near(9900 - hp(state), attack * p.moduleScale);
    const before = hp(state);
    state = update(state, host.ref, setHitRateContribution("ARTS", {
        id: "scenario/no-arts-hit", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    state = advanceUntil(state, current => current.events.some(event =>
        event.type === "ACTION_RELEASED" && event.execution.host === host.ref), 100);
    assert.equal(hp(state), before);
    state = damage(state, { attackHit: null, source: victim.ref, target: host.ref, attackType: "BUFF", parameters: hit(10, "TRUE") }).state;
    near(before - hp(state), attack * p.moduleScale);
    state = finish(state, started.value);
    const after = hp(state);
    state = damage(state, { attackHit: null, source: victim.ref, target: host.ref, attackType: "BUFF", parameters: hit(10, "TRUE") }).state;
    assert.equal(hp(state), after);
});
