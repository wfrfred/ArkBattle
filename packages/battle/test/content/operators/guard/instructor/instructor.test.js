// Contract: [教官特性](../../../../../../../docs/content/operators/guard/instructor/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, emptyDeployment, player } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { near, placeOperator, target } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { resolve } from "../../../../../dist/content/operators/guard/instructor/swire/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/instructor/swire/unit.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { resolve as resolvePallas } from "../../../../../dist/content/operators/guard/instructor/pallas/parameters.js";
import * as pallas from "../../../../../dist/content/operators/guard/instructor/pallas/unit.js";
import { all, canDeploy } from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { updateTile } from "../../../../../dist/core/battle/battlefield.js";
import { get as getTile } from "../../../../../dist/core/battlefield/map/map.js";

const configuration = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };

test("Instructor attack scale depends on the source's own blocking, and INS-X raises it", () => {
    const basic = placeOperator(battle(), create(resolve(configuration, tables)), [1, 1]);
    const equipped = placeOperator(basic.state, create(resolve({
        ...configuration, module: { id: "uniequip_002_swire", level: 1 },
    }, tables)), [4, 1]);
    const held = target(equipped.state, [1.5, 1], { blockable: { volume: 1, restrictions: [] } });
    const other = target(held.state, [4.5, 1], { blockable: { volume: 1, restrictions: [] } });
    const free = target(other.state, [3, 1], { blockable: { volume: 1, restrictions: [] } });
    let state = blocking.acquire(free.state, basic.ref, held.ref);
    state = blocking.acquire(state, equipped.ref, other.ref);
    const power = (source, victim) => damage(state, { attackHit: null,
        source, target: victim, attackType: "ADDITION", applyWay: "NONE", parameters: parameters(100),
    }).value.application.hpLoss;
    near(power(basic.ref, held.ref), 100);
    near(power(basic.ref, other.ref), 120);
    near(power(basic.ref, free.ref), 120);
    near(power(equipped.ref, other.ref), 100);
    near(power(equipped.ref, held.ref), 130);
    near(power(equipped.ref, free.ref), 130);
});

test("INS-Y adds ranged tiles while retaining melee placement for both the card and the unit", () => {
    const p = resolvePallas({ ...configuration, module: { id: "uniequip_003_pallas", level: 1 } }, tables);
    const initial = battle([], {
        initialCards: [{ definition: pallas.createCard(p), unitDefinition: pallas.create(p) }],
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } },
    });
    const [card] = all(initial, player(initial));
    assert.equal(card.unitDefinition.deployable.placement, "ALL");
    for (const [placement, elevation] of [["MELEE", "LOWLAND"], ["RANGED", "HIGHLAND"]]) {
        const tilePosition = [1, 1];
        const tile = getTile(initial.battlefield.map, tilePosition);
        const state = updateTile(initial, tilePosition, { ...tile.state, placement, elevation });
        assert.ok(canDeploy(state, { card: card.ref, tilePosition, direction: "RIGHT", quote: null }));
    }
});
