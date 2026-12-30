import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { initialCard, type State as BattleState } from "../../../../../../core/battle/index.js";
import type { Ref } from "../../../../../../core/ref.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import type { ActionCapability } from "../../../../../../core/unit/capability/action/index.js";
import type {
    ActivationRef,
    SkillCapability,
} from "../../../../../../core/unit/capability/skill/index.js";
import type { Unit } from "../../../../../../core/unit/index.js";
import { associatedCard, ownerOf, requireActiveOwner } from "../../../../common/summon-owner.js";
import { tokenId, type Parameters } from "../parameters.js";
import { applyBonus, create, type ShieldBonus } from "./unit.js";

export function boostCurrentShield(
    battle: BattleState,
    host: Ref<Unit & ActionCapability & SkillCapability>,
    activation: ActivationRef,
    bonus: ShieldBonus,
) {
    const shield = associatedCard(battle, ownerOf(battle, host), tokenId)?.units[0];

    return shield?.get(battle)?.lifecycle === "ACTIVE" &&
        activation.get(battle)?.lifecycle === "ACTIVE"
        ? applyBonus(battle, host, activation, shield, bonus)
        : battle;
}

function createCard({ attributes }: Parameters["shield"]): cards.Definition<object, "UNIQUE"> {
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
        selectionRestrictions: [requireActiveOwner],
        deploymentRestrictions: [],
        hooks: Hooks.empty(),
        initialize: (battle) => ({ state: battle, value: {} }),
    };
}

export function shieldCard(shield: Parameters["shield"], bonus: ShieldBonus | null) {
    return initialCard({
        definition: createCard(shield),
        unitDefinition: create(shield, bonus),
    });
}
