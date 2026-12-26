// Contract: [推击手](../../../../../../../docs/content/operators/specialist/push-stroker/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { dp, retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { create as createMap } from "../../../../../dist/core/battlefield/map/map.js";
import { Tiles } from "../../../../../dist/core/battlefield/map/tiles.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { shifter } from "../../../../../dist/core/unit/capability/shifting/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { battle, emptyDeployment, account, player } from "../../../../helpers/battle.js";
import { advanceTo, near, target } from "../../../../helpers/scenario.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { deploy, loss, movable, setup, x, y } from "./scenario.js";

test("Push Stroker melee reserves a slot for a blocked flyer behind the host and fills by current capacity", () => {
    const h = setup(0);
    const held = target(h.state, [1.25, 2], {
        layer: { type: "AIR" },
        blockable: { volume: 1, restrictions: [] },
    });
    const first = movable(held.state, [3, 2]);
    const second = target(first.state, [3, 2.2]);
    let state = update(second.state, h.ref, blocker.setRule(blocker.air));
    state = blocking.acquire(state, h.ref, held.ref);
    const hits = (s) => [held, first, second].map((e) => loss(s, e.ref));
    const atk = h.parameters.attributes.attack;
    const normal = advanceTo(state, 17);
    assert.deepEqual(hits(normal), [atk, atk, 0]);
    assert.equal(first.ref.get(normal).shiftable.unbalance, null);
    const capacity = (change) =>
        update(
            state,
            h.ref,
            blocker.setCapacityContribution({ id: "capacity", group: null, value: [change] }),
        );
    assert.deepEqual(hits(advanceTo(capacity({ type: "ZERO" }), 17)), [0, atk, 0]);
    assert.deepEqual(hits(advanceTo(capacity({ type: "ADD", value: 1 }), 17)), [atk, atk, atk]);
});

test("PUS-X needs full DP up front and returns half of the current deployment on ALL and RANGED only", () => {
    const h = setup(0, x, { potential: 2 });
    const { tiles } = h.initial.battlefield.map;
    const map = createMap(
        1,
        2,
        Tiles.empty()
            .add(tiles.get(0))
            .add(tiles.get(1))
            .replace(0, { ...tiles.get(0).state, placement: "MELEE" })
            .replace(1, { ...tiles.get(1).state, placement: "RANGED", elevation: "HIGHLAND" }),
        [],
        [],
    );
    const { definition, unitDefinition } = h.card.get(h.initial);
    const initial = battle([], {
        map,
        initialCards: [{ definition, unitDefinition }],
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 19 } },
    });
    const [card] = cards.all(initial, player(initial));
    assert.deepEqual(cards.positions(initial, card.ref), []);
    const ready = dp.modify(initial, player(initial), 1);
    assert.equal(account(deploy(ready, card.ref, [0, 0]).state).dp.balance, 0);
    assert.equal(account(deploy(ready, card.ref, [1, 0]).state).dp.balance, 10);
    assert.equal(account(h.state).dp.balance, 89);
    const back = retreat(h.state, h.ref);
    const next = advanceTo(back, h.card.get(back).supply.cooldown);
    assert.equal(
        account(next).dp.balance - account(deploy(next, h.card, [1, 1]).state).dp.balance,
        15,
    );
});

test("PUS-Y counts enemies and loses its extra force between two pushes from one S1", () => {
    const h = setup(0, y);
    const heavy = target(h.state, [2.5, 2], { blockable: { volume: 2, restrictions: [] } });
    const single = blocking.acquire(heavy.state, h.ref, heavy.ref);
    assert.equal(shifter.resolveBaseForceLevel(single, h.ref.get(single)), 0);
    const a = movable(h.state, [2.5, 2.15], 2);
    const b = movable(a.state, [2.5, 1.85], 2);
    const both = blocking.acquire(blocking.acquire(b.state, h.ref, a.ref), h.ref, b.ref);
    const hit = advanceTo(modify(both, h.ref, 5, false).state, 15);
    near(a.ref.get(hit).shiftable.unbalance.velocity[0], 4.5 / 30);
    near(b.ref.get(hit).shiftable.unbalance.velocity[0], 4 / 30);
});
