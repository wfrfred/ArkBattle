import type { State } from "../../../../../../core/battle/index.js";
import type { Deployment } from "../../../../../../core/battle/deployment/index.js";
import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../../core/battle/deployment/deck/index.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import type { Definition } from "../../../../../../core/unit/capability/skill/index.js";
import { remove, type Unit } from "../../../../../../core/unit/index.js";
import { targetable, vitality } from "../../../../../common/capabilities.js";
import { normal } from "../../../../../terrain/condition.js";
import {
    ownerDeployment,
    ownerOf,
    requireActiveOwner,
    type Owner,
} from "../../../../common/summon-owner.js";
import { sanctuary, type Host } from "../aura.js";
import { tokenId, type Nightlight } from "../parameters.js";

function find(battle: State, deployment: Ref<Deployment>, owner: Owner) {
    return cards
        .all(battle, deployment)
        .find(
            ({ unitDefinition: d }) =>
                d.id === tokenId && "nightlightOwner" in d && d.nightlightOwner === owner.reference,
        );
}

function create(owner: Owner, p: Nightlight) {
    const passive: Definition<object, object, Host> = {
        ...p.passive,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "PASSIVE",
            startup: null,
            requirement: 0,
            cost: 0,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host) => sanctuary(battle, host, p.shelter, p.scale),
        },
    };

    return {
        id: tokenId,
        nightlightOwner: owner.reference,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: [], filters: [] },
        targetable: targetable("DEVICE", "CREATION_ORDER", p.attributes.taunt),
        vitality: vitality(p.attributes),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        occupancy: { slot: "OCCUPANT" },
        range: { tiles: p.range },
        deployable: { placement: p.position, retreatRestrictions: [], refund: null },
        skill: { definition: passive },
        hooks: Hooks.empty(),
    } as const;
}

export function issue(battle: State, host: Ref<Unit>, p: Nightlight) {
    const owner = ownerOf(battle, host);
    const deployment = ownerDeployment(battle, owner);
    if (deployment === null) {
        return battle;
    }

    const existing = find(battle, deployment, owner);
    if (existing) {
        return replace(battle, cards.supply.recharge(existing, 1));
    }

    const initialized = cards.initialize(battle, deployment, {
        unitDefinition: create(owner, p),
        definition: {
            policy: "UNIQUE",
            slot: 0,
            dp: { parameters: cards.dp.create({ cost: p.attributes.cost }), increase: false },
            supply: {
                stock: 1,
                consumption: 1,
                stockLimit: 1,
                activeLimit: 1,
                cooldown: secondsToTicks(p.attributes.redeployTime),
            },
            deployment: cards.standardDeployment,
            selectionRestrictions: [requireActiveOwner(owner)],
            acceptsUnitPlacement(battle, { tilePosition, direction }) {
                const tile = get(battle.battlefield.map, tilePosition)?.state;

                return (
                    direction === null &&
                    tile !== undefined &&
                    tile.placement !== "NONE" &&
                    (tile.siteCondition === null || tile.siteCondition === normal)
                );
            },
            hooks: Hooks.empty(),
            initialize: (state) => ({ state, value: {} }),
        },
    });

    return cards.add(initialized.state, initialized.value);
}

export function recall(battle: State, host: Ref<Unit>) {
    const owner = ownerOf(battle, host);
    const deployment = ownerDeployment(battle, owner);
    if (deployment === null) {
        return battle;
    }

    const card = find(battle, deployment, owner);
    if (!card) {
        return battle;
    }
    for (const unit of card.units) {
        if (unit.get(battle)?.lifecycle === "ACTIVE") {
            battle = remove(battle, unit, { reason: "SCRIPT" });
        }
    }

    const current = ref(card).get(battle)!;

    return replace(battle, cards.supply.consume(current, current.supply.stock));
}
