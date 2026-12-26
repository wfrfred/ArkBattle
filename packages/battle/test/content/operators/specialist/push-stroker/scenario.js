import { player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import {
    resolve,
    tokenId,
} from "../../../../../dist/content/operators/specialist/push-stroker/weedy/parameters.js";
import * as weedy from "../../../../../dist/content/operators/specialist/push-stroker/weedy/unit.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { attribute } from "../../../../helpers/attribute.js";
import { deployOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

export const x = { id: "uniequip_002_weedy", level: 3 };
export const y = { id: "uniequip_003_weedy", level: 3 };
export function setup(skillIndex, module = null, configuration = {}) {
    const parameters = resolve(
        {
            elite: 2,
            level: 90,
            trust: 100,
            potential: 1,
            skillIndex,
            skillLevel: 10,
            module,
            ...configuration,
        },
        tables,
    );
    const host = deployOperator(weedy, parameters, [2, 2], { rows: 7, columns: 10 });
    const cannon = cards.all(host.state, player(host.state)).find((c) => c.unitDefinition.id === tokenId)?.ref;
    return { ...host, cannon, parameters };
}
export function deploy(state, card, tilePosition, direction = "RIGHT") {
    const result = deployUnit(state, { card, tilePosition, direction, quote: null });
    assert.ok(result.value);
    return { state: result.state, ref: result.value };
}
export function movable(state, position, mass = 1) {
    return target(
        state,
        position,
        {
            locomotion: {
                speed: attribute(1),
                halfBodyWidth: 0.1,
                steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
            },
            shiftable: {
                massLevel: attribute(mass),
                restrictions: [],
                body: {
                    shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 },
                    mass: 1,
                    frictionFactor: 0,
                },
            },
            blockable: { volume: 1, restrictions: [] },
        },
        { locomotion: { mode: "WALK" } },
    );
}
export const loss = (state, ref) => 10000 - ref.get(state).vitality.health.hp;
