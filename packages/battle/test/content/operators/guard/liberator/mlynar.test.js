// Contract: [玛恩纳](../../../../../../../docs/content/operators/guard/liberator/mlynar.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { receiving } from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { invisible, camouflage } from "../../../../../dist/core/effects/visibility.js";
import { setHook, update } from "../../../../../dist/core/unit/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { barrier } from "../../../../../dist/core/effects/protection/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { operate } from "../../../../../dist/core/unit/capability/skill/index.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { advanceTo, advanceUntil, near, target } from "../../../../helpers/scenario.js";
import { activate, deploy } from "./scenario.js";

test("retaliation protects a later Kazimierz ally through a barrier and shares the incoming hit", () => {
    const { state, base } = deploy(0, null);
    const ally = target(state, [5, 1], {
        side: { value: "ALLY" }, tags: { groups: ["kazimierz"], filters: [] },
        profession: { base: "GUARD", sub: "DREADNOUGHT", extra: [] },
    });
    const enemy = target(ally.state, [6, 1]);
    const shield = install(enemy.state, ally.ref, barrier(200), effectInitial);
    const hit = attackHit => damage(shield.state, {
        source: enemy.ref, target: ally.ref, attackHit, applyWay: "RANGED", parameters: parameters(100),
    }).state;
    const blocked = hit("HIT");
    assert.equal(ally.ref.get(blocked).vitality.health.hp, 10000);
    near(enemy.ref.get(blocked).vitality.health.hp, 10000 - base * 0.15);
    const missed = hit("HIT_FAILED");
    assert.equal(enemy.ref.get(missed).vitality.health.hp, 10000);
    assert.ok(missed.events.some(event => event.type === "DAMAGE" && event.targetUnitId === enemy.ref.id &&
        event.damageType === "TRUE" && event.amount === 0));
});

test("S2 retains charge on a second strike kill but not a retaliation kill when stopped", () => {
    const { state, ref, base } = deploy(1);
    const enemy = target(state, [2, 1], { vitality: vitality(2000) });
    const active = activate(enemy.state, ref);
    const first = advanceUntil(active, b => enemy.ref.get(b).vitality.health.hp < 2000, 14);
    const second = advanceUntil(first, b => !enemy.ref.get(b), 12);
    function nextCharge(battle) {
        const stopped = operate(battle, ref.get(battle).skill.activation.ref, "STOP");
        assert.ok(stopped.value);
        const next = advanceTo(stopped.state, 30);
        return resolveAttack(next, ref.get(next));
    }
    near(nextCharge(second), base * 2.05);
    const attacker = target(state, [2, 1], { vitality: vitality(10) });
    const armed = update(attacker.state, attacker.ref, setHook(receiving, {
        id: "counter", priority: 0,
        accepts: (_, context) => context.type === "DAMAGE" && context.request.parameters.type === "PHYSICAL",
        invoke(battle, _, pending) {
            const hit = damage(battle, {
                source: attacker.ref, target: ref, attackHit: null, parameters: parameters(1),
            });
            return { state: hit.state, value: pending };
        },
    }));
    const counter = advanceUntil(activate(armed, ref), b => !attacker.ref.get(b), 14);
    near(nextCharge(counter), base * 1.05);
});

test("S3 charges all ground and air hits at the pre-kill scale then debits primary and added kills", () => {
    const { state, ref, base } = deploy(2);
    const added = target(state, [2, 1], { vitality: vitality(5) });
    const primary = target(added.state, [2, 1.2], { vitality: vitality(1100), layer: { type: "AIR" } });
    const survivor = target(primary.state, [2, 0.8]);
    const active = activate(survivor.state, ref);
    const power = base * 3;
    const result = advanceUntil(active, b => !primary.ref.get(b), 20);
    assert.equal(added.ref.get(result), undefined);
    near(survivor.ref.get(result).vitality.health.hp, 10000 - power * (1.8 * 1.15 + 0.12));
    near(resolveAttack(result, ref.get(result)), base * 2.8);
});

test("S3 adds damage to retaliation against camouflage but respects invisibility at contact", () => {
    const { state, ref, base } = deploy(2);
    const enemy = target(state, [2, 1]);
    function retaliation(effect) {
        const hidden = install(enemy.state, enemy.ref, effect, effectInitial);
        const active = activate(hidden.state, ref);
        const result = damage(active, {
            source: enemy.ref, target: ref, attackHit: null, parameters: parameters(1),
        });
        return 10000 - enemy.ref.get(result.state).vitality.health.hp;
    }
    near(retaliation(invisible), base * 3 * 0.15);
    near(retaliation(camouflage), base * 3 * (0.15 + 0.12));
});
