import { player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import {
    resolve,
    tokenId,
} from "../../../../../dist/content/operators/sniper/heavyshooter/pozemka/parameters.js";
import * as pozemka from "../../../../../dist/content/operators/sniper/heavyshooter/pozemka/unit.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { dodge } from "../../../../../dist/core/effects/protection/index.js";
import { deployOperator } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

export const x = { id: "uniequip_003_bgsnow", level: 3 };
export const y = { id: "uniequip_002_bgsnow", level: 3 };

export function configuration(skillIndex, module = null, potential = 1) {
    return resolve(
        { elite: 2, level: 90, trust: 100, potential, skillIndex, skillLevel: 10, module },
        tables,
    );
}
export function setup(skillIndex, module = null, potential = 1) {
    const parameters = configuration(skillIndex, module, potential);
    const host = deployOperator(pozemka, parameters, [2, 2], { rows: 7, columns: 9, rngState: 1 });
    const card = cards.all(host.state, player(host.state)).find((c) => c.unitDefinition.id === tokenId);
    return { ...host, machine: card.ref, parameters };
}

export function deploy(state, card, tilePosition, direction) {
    const result = deployUnit(state, { card, tilePosition, direction, quote: null });
    assert.ok(result.value);
    return { state: result.state, ref: result.value };
}

export function evade({ state, ref }) {
    return install(state, ref, dodge(1, ["PHYSICAL"]), {
        source: null,
        scopes: [],
        enabled: true,
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
    }).state;
}

export function loss(state, ref) {
    return 10000 - ref.get(state).vitality.health.hp;
}
