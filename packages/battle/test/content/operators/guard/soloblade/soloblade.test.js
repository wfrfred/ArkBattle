// Contract: [Content](../../../../../../../docs/content/operators/guard/soloblade/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as targeting from "../../../../../dist/core/battle/targeting/index.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { undead } from "../../../../../dist/core/effects/protection/index.js";
import { all, ref, setHook, update } from "../../../../../dist/core/unit/index.js";
import { targetFormula } from "../../../../../dist/core/battle/resource/hp/healing/index.js";
import { deploy } from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { advanceTo, near } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { hellagur, setup, target, hp, hit } from "./scenario.js";

const moduleX = { id: "uniequip_002_utage", level: 1 };

test("Soloblade trait heals during damage output even when the target subsequently blocks, and Utage excludes friendly targets", () => {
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

test("Hellagur heals on friendly HP damage output but not on LOSS", () => {
    const { state, ref: host } = hellagur();
    const ally = target(hit(state, host, 500).state, "ALLY");
    const before = hp(ally.state, host);
    const loss = damage(ally.state, {
        source: host, target: ally.ref, attackHit: null, nature: "LOSS", parameters: parameters(100, "TRUE"),
    });
    assert.equal(hp(loss.state, host), before);
    const ordinary = hit(loss.state, ally.ref, 100, "PHYSICAL", host);
    assert.equal(hp(ordinary.state, host), before + 70);
});

test("SBL-X shelter activates only below its health threshold and ends on recovery", () => {
    const { state: initial, ref: host } = setup({ module: moduleX });
    const full = hp(initial, host);
    let state = hit(initial, host, full / 2).state;
    state = step(state, []);
    const wounded = hit(state, host, 100, "ARTS");
    assert.equal(wounded.value.application.hpLoss, 100);
    state = step(wounded.state, []);
    assert.equal(hit(state, host, 100, "ARTS").value.application.hpLoss, 75);
    state = vitality.increaseHp(state, host, 200).state;
    state = step(state, []);
    assert.equal(hit(state, host, 100, "ARTS").value.application.hpLoss, 100);
});

test("SBL-Y defers to undead, then saves one lethal loss and heals through ordinary modifiers", () => {
    const { state: initial, ref: host, card } = hellagur({ module: { id: "uniequip_003_helage", level: 1 } });
    const full = hp(initial, host);
    const guard = effects.install(initial, host, undead, effectInitial);
    let state = hit(guard.state, host, full).state;
    assert.equal(hp(state, host), 1);
    state = vitality.increaseHp(effects.remove(state, guard.value), host, 100).state;
    state = update(state, host, setHook(targetFormula, {
        id: "test/reduced-healing",
        priority: 0,
        invoke: (state, _context, value) => ({
            state, value: { ...value, multiplier: value.multiplier * 0.5 },
        }),
    }));
    const saved = damage(state, {
        source: null, target: host, attackHit: null, nature: "LOSS", parameters: parameters(full, "TRUE"),
    });
    assert.equal(saved.value.application.hpLoss, 100);
    near(hp(saved.state, host), 1 + full * 0.15);
    const killed = hit(saved.state, host, full);
    assert.equal(killed.value.killed, true);
    const ready = advanceTo(killed.state, killed.state.tick + card.get(killed.state).supply.cooldown);
    const next = deploy(ready, { card, tilePosition: [1, 0], direction: "RIGHT", quote: null });
    const redeployed = all(next).find(unit => unit.deployable?.card === card);
    assert.equal(hit(next, ref(redeployed), full).value.killed, false);
});
