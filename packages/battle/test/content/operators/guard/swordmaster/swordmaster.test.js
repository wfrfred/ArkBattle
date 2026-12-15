// Contract: [Swordmaster](../../../../../../../docs/content/operators/guard/swordmaster/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { setPosition, update } from "../../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { advanceUntil, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { accuracy, movable, observe, setupDegenbrecher, setupIrene } from "./scenario.js";

test("one attack locks the same target across two frames, samples accuracy once and restores one SP", () => {
    const { state, ref } = setupDegenbrecher(0);
    const first = target(state, [2, 1]);
    const second = target(first.state, [2, 1]);
    const ready = accuracy(second.state, ref, 0.5);
    const started = advanceUntil(ready, s => s.events.some(e => e.type === "DAMAGE"), 15);
    const later = observe(update(started, first.ref, setPosition([6, 1])), 12);
    const hits = [...started.events.filter(e => e.type === "DAMAGE"), ...later.hits];
    assert.deepEqual(hits.map(hit => [hit.tick, hit.targetUnitId]), [[12, first.ref.id], [20, first.ref.id]]);
    assert.ok(hits.every(hit => hit.amount > 0));
    assert.equal(ref.get(later.state).skill.sp.value, 1);
});

test("SWO-X scales skill output after defense including S2's separate timed attacks", () => {
    const { state, ref, p } = setupDegenbrecher(1, { id: "uniequip_002_blkkgt", level: 1 }, 5);
    const victim = target(state, [2, 1], { vitality: vitality(20000, { defense: attribute(400) }) });
    const { hits } = observe(chargeAndRequest(victim.state, ref, 2), 15);
    near(hits[0].amount, (p.attributes.attack * 3.1 * 1.6 - 400 * 0.75) * 1.1);
});

test("SWO-Y removes flat defense before proportional penetration", () => {
    const { state, ref, p } = setupIrene(1, { id: "uniequip_002_irene", level: 1 }, 1);
    const victim = movable(state, [3, 1], 3, { vitality: vitality(10000, { defense: attribute(570) }) });
    const { hits } = observe(chargeAndRequest(victim.state, ref, 2), 15);
    near(hits[0].amount, p.attributes.attack * 4 - 250);
});
