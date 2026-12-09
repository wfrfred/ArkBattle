// Contract: [Highmore](../../../../../docs/content/operators/guard/reaper/highmore.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { setup } from "./scenario.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { vitality } from "../../../../helpers/attribute.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { untargetable } from "../../../../../dist/core/effects/visibility.js";
import { remove } from "../../../../../dist/core/unit/index.js";

test("Elemental recovery operates independently at full HP", () => {
    const host = setup();
    const victim = target(host.state, [3,1]);
    const request = {
        source: victim.ref, target: host.ref, applyWay: "NONE", attackType: "NORMAL",
        nature: "DAMAGE", parameters: { type: "NEURAL", power: 200 },
    };
    let state = ep.applyDamage(request, ep.calculateDamage(victim.state, request, null), null).state;
    const before = host.ref.get(state).elemental.ep.NEURAL;
    state = advanceUntil(state, current => victim.ref.get(current).vitality.health.hp < 10000, 30);
    state = advanceTo(state, state.tick + 3);
    assert.equal(host.ref.get(state).elemental.ep.NEURAL, before + host.parameters.elementalHealing);
    assert.equal(host.ref.get(state).vitality.health.hp, host.parameters.attributes.maxHp);
});

test("S1 reselects targets after its first strike", () => {
    const host = setup({ skillIndex: 0 });
    const victim = target(host.state, [3,1], { vitality: vitality(100) });
    let state = skills.modify(victim.state, host.ref, host.parameters.skill.cost, false).state;
    state = advanceUntil(state, current => victim.ref.get(current) === undefined, 30);
    const next = target(state, [3,1]);
    state = advanceTo(next.state, next.state.tick + 2);
    near(next.ref.get(state).vitality.health.hp, 10000 - host.parameters.attributes.attack * host.parameters.skill.scale);
});

test("S2 heals on contact death, but not nondeath departure or after ending", () => {
    const host = setup();
    let state = applyAdjustment(host.state, { source: null, killer: null, target: host.ref, delta: -1200 }, null).state;
    const first = target(state, [3,0], { layer: { type: "AIR" } });
    const second = target(first.state, [3,1], { layer: { type: "AIR" } });
    const third = target(second.state, [3,2], { layer: { type: "AIR" } });
    const outside = target(third.state, [6,1], { layer: { type: "AIR" } });
    state = install(outside.state, first.ref, untargetable, { source: first.ref, scopes: [], resistable: false, durable: false, enabled: true, expiration: { type: "INFINITE" } }).state;
    state = chargeAndRequest(state, host.ref, host.parameters.skill.cost);
    state = advanceUntil(state, s => host.ref.get(s).skill.activation?.lifecycle === "ACTIVE", 20);
    const before = host.ref.get(state).vitality.health.hp;
    state = damage(state, { attackHit: null, source: null, target: first.ref, parameters: parameters(10000,"TRUE") }).state;
    const after = before + host.parameters.attributes.maxHp * host.parameters.skill.healRatio;
    near(host.ref.get(state).vitality.health.hp, after);
    state = damage(state, { attackHit: null, source: null, target: outside.ref, parameters: parameters(10000,"TRUE") }).state;
    near(host.ref.get(state).vitality.health.hp, after);
    state = remove(state, second.ref, { reason: "SCRIPT" });
    near(host.ref.get(state).vitality.health.hp, after);
    state = skills.finish(state, skills.ref(host.ref.get(state).skill.activation));
    state = damage(state, { attackHit: null, source: null, target: third.ref, parameters: parameters(10000, "TRUE") }).state;
    near(host.ref.get(state).vitality.health.hp, after);
});
