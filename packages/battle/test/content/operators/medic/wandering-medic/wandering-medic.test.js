// Contract: [Wandering medic](../../../../../../../docs/content/operators/medic/wandering-medic/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../../../../dist/core/battle/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { setPosition, update } from "../../../../../dist/core/unit/index.js";
import { resolve as resolveEyjafjalla } from "../../../../../dist/content/operators/medic/wandering-medic/eyjafjalla-the-hvit-aska/parameters.js";
import { create as createEyjafjalla } from "../../../../../dist/content/operators/medic/wandering-medic/eyjafjalla-the-hvit-aska/unit.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/medic/wandering-medic/chestnut/parameters.js";
import { create } from "../../../../../dist/content/operators/medic/wandering-medic/chestnut/unit.js";
import { targets } from "../../../../../dist/content/operators/medic/wandering-medic/targeting.js";
import { get as tileAt } from "../../../../../dist/core/battlefield/map/map.js";
import { update as changeTile } from "../../../../../dist/core/battlefield/tile.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { healFree } from "../../../../../dist/core/effects/protection/index.js";
import { isRecovering } from "../../../../../dist/core/unit/capability/elemental/index.js";
import { resolveRange } from "../../../../../dist/core/unit/capability/range/index.js";
import { allyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { elemental, attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { placeOperator, target } from "../../../../helpers/scenario.js";
import { battle } from "../../../../helpers/battle.js";

const base = {
    elite: 2,
    level: 70,
    potential: 5,
    skillLevel: 10,
    module: { id: "uniequip_002_chnut", level: 3 },
    trust: 100,
    skillIndex: 0,
};

function setup(skillIndex, highMaxEp = 5000) {
    const actor = placeOperator(battle(), create(resolve({ ...base, skillIndex }, tables)), [0, 1]);
    const ally = {
        side: { value: "ALLY" },
        vitality: vitality(10000),
        occupancy: { slot: "OCCUPANT" },
        elemental: { ...elemental(allyBursts), maxEp: attribute(5000, 1) },
    };
    const ground = target(actor.state, [1, 1], ally, {
        occupancy: { tile: [1, 1], direction: null },
    });
    const tile = [2, 1];
    const field = ground.state.battlefield;
    const high = target(
        {
            ...ground.state,
            battlefield: changeTile(field, tile, {
                ...tileAt(field.map, tile).state,
                elevation: "HIGHLAND",
            }),
        },
        tile,
        { ...ally, elemental: { ...ally.elemental, maxEp: attribute(highMaxEp, 1) } },
        { occupancy: { tile, direction: null } },
    );
    const side = target(high.state, [1, 2], ally, { occupancy: { tile: [1, 2], direction: null } });
    return {
        state: side.state,
        medic: actor.ref,
        ground: ground.ref,
        high: high.ref,
        side: side.ref,
    };
}

function injure(state, target, power) {
    const request = {
        source: null,
        target,
        parameters: { type: "BURN", power },
        nature: "DAMAGE",
        applyWay: "NONE",
        attackType: "NONE",
    };
    return ep.deal(state, request).state;
}
function wound(state, target, power) {
    return damage(state, {
        attackHit: null,
        source: null,
        target,
        parameters: parameters(power, "TRUE"),
    }).state;
}

test("Wandering medics admit both HP and EP needs and prioritize their selected ordering", () => {
    const { state: initial, medic, ground, high, side } = setup(0, 1000);
    let state = wound(initial, ground, 2000);
    state = injure(state, high, 500);
    const select = (epFirst) =>
        targets(state, medic.get(state), resolveRange(medic.get(state)), epFirst);
    assert.deepEqual(select(false), [ground]);
    assert.deepEqual(select(true), [high]);

    state = injure(state, ground, 3900);
    state = wound(state, high, 2000);
    assert.deepEqual(select(false), [high]);
    assert.deepEqual(select(true), [high]);

    state = effects.install(state, high, healFree, {
        source: null,
        scopes: [],
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
        enabled: true,
    }).state;
    state = injure(state, side, 5000);
    assert.ok(isRecovering(side.get(state)));
    state = wound(state, side, 3000);
    assert.deepEqual(select(false), [side]);
    assert.deepEqual(select(true), [ground]);
});

test("WDM-Y counts recovering ground allies even when they need no healing, and never stacks", () => {
    const config = { ...base, module: { id: "uniequip_003_agoat2", level: 1 } };
    const actor = placeOperator(
        battle(),
        createEyjafjalla(resolveEyjafjalla(config, tables)),
        [1, 1],
    );
    const ally = { side: { value: "ALLY" }, elemental: elemental(allyBursts) };
    const ground = target(actor.state, [2, 1], ally);
    let state = ep.deal(ground.state, {
        source: null,
        target: ground.ref,
        parameters: { type: "NECROSIS", power: 1000 },
        nature: "DAMAGE",
        applyWay: "NONE",
        attackType: "NONE",
    }).state;
    state = step(state, []);
    const self = actor.ref.get(state);
    assert.ok(isRecovering(ground.ref.get(state)));
    assert.deepEqual(targets(state, self, resolveRange(self), false), []);
    assert.equal(resolveSpeed(self), 108);
    const other = target(state, [3, 1], ally);
    const air = target(other.state, [2, 2], { ...ally, layer: { type: "AIR" } });
    state = step(injure(injure(air.state, air.ref, 100), other.ref, 100), []);
    assert.equal(resolveSpeed(actor.ref.get(state)), 108);
    state = update(state, ground.ref, setPosition([7, 1]));
    state = step(update(state, other.ref, setPosition([7, 2])), []);
    assert.equal(resolveSpeed(actor.ref.get(state)), 100);
});
