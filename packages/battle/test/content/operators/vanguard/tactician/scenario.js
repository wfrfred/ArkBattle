import assert from "node:assert/strict";
import { tables } from "../../../../helpers/tables.js";
import { battle, player } from "../../../../helpers/battle.js";
import { operatorCard } from "../../../../helpers/scenario.js";
import * as mitm from "../../../../../dist/content/operators/vanguard/tactician/mitm/unit.js";
import { resolve, operatorId, tokenId } from "../../../../../dist/content/operators/vanguard/tactician/mitm/parameters.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { all } from "../../../../../dist/core/unit/index.js";

const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
export const mod = { id: "uniequip_002_mitm", level: 3 };

export function request(card, tilePosition, direction = null) {
    return { card, tilePosition, direction, quote: null };
}

export function deploy(state, card, tile, direction = null) {
    const previous = card.get(state).units;
    state = cards.deploy(state, request(card, tile, direction));
    const value = card.get(state).units.find(ref => !previous.includes(ref));
    assert.ok(value);
    return { state, value };
}

export function setup(config = {}) {
    const p = resolve({ ...profile, ...config }, tables);
    const initial = battle([], {
        initialCards: [operatorCard(mitm, p)],
        deployment: { costCeiling: 99, dp: { min: 0, max: 99, initial: 50, recoveryInterval: null }, slot: { limit: 1 } },
    });
    const ownerCard = cards.all(initial, player(initial)).find(card => card.unitDefinition.id === operatorId).ref;
    const tokenCard = cards.all(initial, player(initial)).find(card => card.unitDefinition.id === tokenId).ref;
    const { state, value: owner } = deploy(initial, ownerCard, [2, 1], "RIGHT");
    return { initial, state, owner, ownerCard, tokenCard, p };
}

export function wrecks(state) {
    return Array.from(all(state)).filter(unit => unit.definition.id === tokenId && unit.definition.rallyPoint !== true);
}
