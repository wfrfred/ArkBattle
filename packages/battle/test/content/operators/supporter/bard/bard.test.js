// Contract: [吟游者](../../../../../../../docs/content/operators/supporter/bard/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as effects from "../../../../../dist/core/effect/index.js";
import {
    advanceTo,
    chargeAndRequest,
    near,
    target,
    placeOperator,
} from "../../../../helpers/scenario.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { healFree } from "../../../../../dist/core/effects/protection/index.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/supporter/bard/skadi-the-corrupting-heart/parameters.js";
import { create } from "../../../../../dist/content/operators/supporter/bard/skadi-the-corrupting-heart/unit.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { ally, attach, hp, speed, attack, skadiHost, civilightHost, story } from "./scenario.js";

test("Bards do not attack and give natural HP recovery through heal-free without a healing event", () => {
    const host = skadiHost(0);
    const friend = ally(host.state, [4, 3]);
    const enemy = target(friend.state, [3, 4]);
    let state = attach(enemy.state, friend.ref, healFree);
    state = applyAdjustment(state, {
        source: null,
        killer: null,
        target: friend.ref,
        delta: -500,
    }).state;
    near(speed(state, host.ref), 418 * 0.1);
    state = advanceTo(state, 60);
    near(hp(state, friend.ref), 9500 + 2 * 418 * 1.06 * 0.1);
    assert.ok(!state.events.some((e) => e.type === "HEAL"));
    assert.equal(hp(state, enemy.ref), 10000);
});

test("BAR-X keeps counting other operators during skills", () => {
    const host = civilightHost(1, story);
    const first = ally(host.state, [3, 4]);
    const second = ally(first.state, [4, 3]);
    let state = advanceTo(second.state, 1);
    state = chargeAndRequest(state, host.ref, 35);
    near(attack(state, host.ref), 426 * 1.08);
    state = advanceTo(remove(state, second.ref, { reason: "SCRIPT" }), 2);
    near(attack(state, host.ref), 426);
});

test("Overlapping songs exclude both bards and select by ratio even when the weaker ratio sampled more", () => {
    const king = civilightHost(1);
    const parameters = resolve(
        { elite: 2, level: 1, trust: 0, potential: 1, skillIndex: 2, skillLevel: 10, module: null },
        tables,
    );
    const singer = placeOperator(king.state, create(parameters), [4, 3]);
    const friend = ally(singer.state, [3, 4]);
    let state = chargeAndRequest(friend.state, king.ref, 35);
    state = chargeAndRequest(state, singer.ref, 35);
    near(attack(state, king.ref), 399);
    near(attack(state, singer.ref), 305 * 1.06);
    near(attack(state, friend.ref), 10 + 305 * 1.06 * 1.1);
    state = remove(state, singer.ref, { reason: "SCRIPT" });
    near(attack(state, friend.ref), 10 + 399);
});

test("A suspended song loses its in-flight bonus and a later sample replaces a cleared bonus", () => {
    const host = civilightHost(1);
    const friend = ally(host.state, [4, 3]);
    let sample;
    let state = attach(friend.state, friend.ref, {
        id: "suspend", group: null, initialize: () => ({}),
        onEnable: (battle, self) => effects.setStartedHook(battle, self.ref, {
            id: "suspend", priority: 0,
            accepts: (current, incoming) => !sample && incoming.get(current).definition.id === "attribute/encourage/attack",
            invoke(current) {
                sample = effects.forHost(current, friend.ref).find(e => e.definition.id === "bard/attack-sample").ref;
                return { state: effects.setEnabled(current, sample, false), value: undefined };
            },
        }),
    });
    state = chargeAndRequest(state, host.ref, 35);
    near(attack(state, friend.ref), 10);
    state = effects.setEnabled(state, sample, true);
    near(attack(state, friend.ref), 409);
    state = effects.removeMatching(state, friend.ref, e => e.definition.id === "attribute/encourage/attack", "CLEARED");
    near(attack(state, friend.ref), 10);
    near(attack(advanceTo(state, 31), friend.ref), 409);
});
