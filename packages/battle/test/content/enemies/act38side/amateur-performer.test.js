// Contract: [Amateur Performer](../../../../../../docs/content/enemies/act38side/amateur-performer.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire, calculateOffset, release } from "../../../../dist/core/battle/blocking/index.js";
import { install, remove } from "../../../../dist/core/effect/index.js";
import { allyUntargetable, invisibleImmunity } from "../../../../dist/core/effects/visibility.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { allowsRestrictions } from "../../../../dist/core/unit/capability/targetable/capability.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { target } from "../../../helpers/scenario.js";

test("the Amateur Performer links same-side immunity to detection only while its cloak exists", () => {
    const guard = target(battle(), [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const peer = target(guard.state, [2, 1]);
    const actor = spawnEnemy(peer.state, "enemy_10031_cnvsld", "WALK");
    const selectable = state => [guard, peer].map(({ ref }) =>
        allowsRestrictions(state, ref.get(state))(actor.ref.get(state)));
    assert.deepEqual(selectable(actor.state), [false, false]);

    const initial = {
        source: peer.ref, scopes: [], expiration: { type: "INFINITE" },
        enabled: true, resistable: false, durable: false,
    };
    const other = install(actor.state, actor.ref, allyUntargetable, initial);
    const detected = install(other.state, actor.ref, invisibleImmunity, { ...initial, source: guard.ref });
    assert.deepEqual(selectable(detected.state), [true, true]);

    const blocked = acquire(detected.state, guard.ref, actor.ref);
    assert.deepEqual(selectable(blocked), [true, false]);
    const released = release(blocked, [actor.ref.get(blocked).blockable.relation]);
    assert.deepEqual(selectable(released), [true, true]);
    assert.deepEqual(selectable(remove(released, detected.value)), [false, false]);
});
