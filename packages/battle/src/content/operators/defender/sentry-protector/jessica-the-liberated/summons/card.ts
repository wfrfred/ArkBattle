import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { get as getTile } from "../../../../../../core/battlefield/map/map.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { hasDirection } from "../../../../../../core/unit/capability/occupancy/index.js";
import type { ActionCapability } from "../../../../../../core/unit/capability/action/index.js";
import type {
    ActivationRef,
    SkillCapability,
} from "../../../../../../core/unit/capability/skill/index.js";
import { entered, type Unit } from "../../../../../../core/unit/index.js";
import { normal as normalSite } from "../../../../../terrain/condition.js";
import {
    activeOwner,
    ownerDeployment,
    ownerOf,
    requireActiveOwner,
    type Owner,
} from "../../../../common/summon-owner.js";
import { tokenId, type Parameters } from "../parameters.js";
import { applyBonus, create, type ShieldBonus } from "./unit.js";

function findCard(battle: BattleState, owner: Owner) {
    const deployment = ownerDeployment(battle, owner);
    if (deployment === null) {
        return undefined;
    }

    return cards
        .all(battle, deployment)
        .find(
            ({ unitDefinition }) =>
                unitDefinition.id === tokenId &&
                "shieldOwner" in unitDefinition &&
                unitDefinition.shieldOwner === owner.reference,
        );
}

export function boostCurrentShield(
    battle: BattleState,
    host: Ref<Unit & ActionCapability & SkillCapability>,
    activation: ActivationRef,
    bonus: ShieldBonus,
) {
    const shield = findCard(battle, ownerOf(battle, host))?.units[0];

    return shield?.get(battle)?.lifecycle === "ACTIVE" &&
        activation.get(battle)?.lifecycle === "ACTIVE"
        ? applyBonus(battle, host, activation, shield, bonus)
        : battle;
}

function createCard(
    { attributes }: Parameters["shield"],
    owner: Owner,
): cards.Definition<object, "UNIQUE"> {
    const resolveOwner = activeOwner(owner);

    return {
        policy: "UNIQUE",
        dp: { parameters: cards.dp.create({ cost: attributes.cost }), increase: false },
        slot: 0,
        supply: {
            stock: 1,
            stockLimit: 1,
            consumption: 1,
            activeLimit: 1,
            cooldown: secondsToTicks(attributes.redeployTime),
        },
        deployment: cards.standardDeployment,
        selectionRestrictions: [requireActiveOwner(owner)],
        acceptsUnitPlacement(battle, { tilePosition, direction }) {
            const source = resolveOwner(battle)?.get(battle);
            const tile = getTile(battle.battlefield.map, tilePosition);

            return (
                direction === null &&
                source !== undefined &&
                hasDirection(source) &&
                Vec2.distanceSquared(source.occupancy.tile, tilePosition) === 1 &&
                tile?.state.elevation === "LOWLAND" &&
                (tile.state.placement === "MELEE" || tile.state.placement === "ALL") &&
                (tile.state.siteCondition === null || tile.state.siteCondition === normalSite)
            );
        },
        hooks: Hooks.empty(),
        initialize: (battle) => ({ state: battle, value: {} }),
    };
}

export function supply(shield: Parameters["shield"], bonus: ShieldBonus | null) {
    return Hooks.empty().set(entered, {
        id: "jessica-the-liberated/shield-supply",
        priority: 0,
        invoke(battle, self) {
            const owner = ownerOf(battle, ref(self));
            const deployment = ownerDeployment(battle, owner);
            if (deployment === null || findCard(battle, owner) !== undefined) {
                return { state: battle, value: undefined };
            }

            const initialized = cards.initialize(battle, deployment, {
                definition: createCard(shield, owner),
                unitDefinition: create(shield, owner, bonus),
            });

            return { state: cards.add(initialized.state, initialized.value), value: undefined };
        },
    });
}
