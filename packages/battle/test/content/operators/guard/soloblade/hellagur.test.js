// Contract: [Hellagur](../../../../../../../docs/content/operators/guard/soloblade/hellagur.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isContentEvent, step } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { advanceTo, advanceUntil, chargeAndActivate, near } from "../../../../helpers/scenario.js";
import { hellagur, target, hp, hit } from "./scenario.js";

test("Hellagur Y2 grants one recovery bonus while unblocked or at most 30% HP", () => {
    const { state, ref: host } = hellagur({ potential: 5, module: { id: "uniequip_003_helage", level: 2 } });
    const enemy = target(state, "ENEMY", [1.5, 0]);
    const held = blocking.search(enemy.state, host);
    const speed = state => resolveRecoverySpeed(state, host.get(state));
    assert.equal(speed(enemy.state), 80);
    assert.equal(speed(held), 0);
    const low = hit(held, host, hp(held, host) * 0.7).state;
    assert.equal(speed(low), 80);
    assert.equal(speed(blocking.release(low, blocking.relations(low))), 80);
    const next = step(low, []);
    near(hp(next, host), hp(low, host) + 80 / 30);
    assert.equal(speed(next), 0);
});

test("Hellagur S1 pays once for two scaled strikes and refunds only if the target dies before release", () => {
    const { state, ref: host } = hellagur();
    const enemy = target(hit(state, host, 500).state, "ENEMY", [1.5, 0]);
    const ready = skills.modify(blocking.search(enemy.state, host), host, 2, false).state;
    const started = step(ready, []);
    assert.equal(host.get(started).skill.sp.value, 0);
    const killed = hit(started, enemy.ref, 10000).state;
    const refunded = advanceUntil(killed, s => !host.get(s).skill.activation, 20);
    assert.equal(host.get(refunded).skill.sp.value, 2);
    const first = advanceUntil(started, s => hp(s, enemy.ref) < 10000, 20);
    const second = advanceUntil(first, s => hp(s, enemy.ref) < hp(first, enemy.ref), 5);
    near(10000 - hp(second, enemy.ref), resolveAttack(ready, host.get(ready)) * 1.75 * 2);
    near(hp(second, host) - hp(ready, host), 140);
    assert.equal(host.get(second).skill.sp.value, 0);
});

test("Hellagur cannot redirect S1 or S2 to another enemy after a lethal first strike", () => {
    for (const skillIndex of [0, 1]) {
        const { state, ref: host } = hellagur({ skillIndex });
        const victim = target(hit(state, host, 500).state, "ENEMY", [1.5, 0], 1);
        const other = target(blocking.search(victim.state, host));
        const ready = skillIndex === 0
            ? skills.modify(other.state, host, 2, false).state
            : chargeAndActivate(other.state, host, 10).state;
        const first = advanceUntil(ready, state => victim.ref.get(state) === undefined, 25);
        const after = advanceTo(first, first.tick + 6);
        assert.equal(hp(after, other.ref), 10000);
        near(hp(first, host), hp(ready, host) + 70);
        if (skillIndex === 0) assert.equal(host.get(after).skill.sp.value, 0);
    }
});

test("Hellagur S2 grants physical dodge and two full attacks per round until the mode ends", () => {
    const { state, ref: host } = hellagur({ skillIndex: 1 });
    const attack = resolveAttack(state, host.get(state));
    const active = chargeAndActivate(state, host, 10);
    const dodged = hit(active.state, host, 1000, "PHYSICAL");
    assert.equal(dodged.value.received.reason, "MISS");
    const wounded = hit(dodged.state, host, 500, "ARTS");
    assert.equal(wounded.value.application.hpLoss, 500);
    const enemy = target(wounded.state, "ENEMY", [1.5, 0]);
    const held = blocking.search(enemy.state, host);
    const first = advanceUntil(held, state => hp(state, enemy.ref) < 10000, 25);
    near(hp(first, enemy.ref), 10000 - attack * 1.8);
    const second = advanceUntil(first, state => hp(state, enemy.ref) < hp(first, enemy.ref), 4);
    near(hp(second, enemy.ref), 10000 - attack * 3.6);
    near(hp(second, host), hp(held, host) + 140);
    const ended = skills.finish(second, active.value);
    near(resolveAttack(ended, host.get(ended)), attack);
    assert.equal(hit(ended, host, 1000, "PHYSICAL").value.type, "APPLIED");
});

test("Hellagur S3 fills three slots at release across the extended range and heals per output", () => {
    const { state, ref: host } = hellagur({ skillIndex: 2 });
    const attack = resolveAttack(state, host.get(state));
    const active = chargeAndActivate(hit(state, host, 500).state, host, 20);
    const primary = target(active.state, "ENEMY", [4, 0]);
    const started = step(primary.state, []);
    assert.ok(started.events.some(event => isContentEvent(event, attackStarted)));
    const extra = target(started);
    const second = target(extra.state, "ENEMY", [3, 0]);
    const third = target(second.state);
    const released = advanceUntil(third.state, state => hp(state, primary.ref) < 10000, 20);
    for (const victim of [primary, second, third]) {
        near(hp(released, victim.ref), 10000 - attack * 2);
    }
    assert.equal(hp(released, extra.ref), 10000);
    assert.deepEqual(released.events.filter(event => event.type === "HEAL").map(event => event.amount), [70, 70, 70]);
});
