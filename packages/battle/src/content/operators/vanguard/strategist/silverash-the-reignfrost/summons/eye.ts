import { initialCard, type State as BattleState } from "../../../../../../core/battle/index.js";
import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import type { Ref } from "../../../../../../core/ref.js";
import { Hooks } from "../../../../../../core/hook.js";
import { deploymentOf } from "../../../../../../core/unit/capability/classification/index.js";
import type { Unit } from "../../../../../../core/unit/index.js";
import { ownerOf, requireActiveOwner } from "../../../../common/summon-owner.js";
import type { Parameters } from "../parameters.js";

interface State {
    readonly exchanges: number;
    readonly affected: readonly Ref<cards.Card>[];
}

const eyeKey = Symbol("silverash-the-reignfrost/eye");

export type Eye = cards.Card<State, "DEFAULT">;

export function findEye(battle: BattleState, host: Ref<Unit>) {
    const deployment = deploymentOf(host.get(battle)!);
    if (!deployment) {
        return;
    }

    const owner = ownerOf(battle, host);

    return cards
        .all(battle, deployment)
        .find(
            (card): card is Eye =>
                eyeKey in card.definition && card.owner?.reference === owner.reference,
        );
}

const locked: cards.DeploymentBehavior = { canDeploy: () => false, deploy: (battle) => battle };

export function eyeCard(eye: Parameters["eye"]) {
    const definition = {
        [eyeKey]: true,
        policy: "DEFAULT",
        dp: { parameters: cards.dp.create({ cost: eye.cost }) },
        slot: 0,
        supply: {
            stock: 0,
            consumption: 0,
            stockLimit: null,
            activeLimit: 0,
            cooldown: eye.cooldown,
        },
        selectionRestrictions: [requireActiveOwner],
        deployment: locked,
        deploymentRestrictions: [],
        hooks: Hooks.empty(),
        initialize: (battle: BattleState) => ({
            state: battle,
            value: { affected: [], exchanges: 0 },
        }),
    } satisfies cards.Definition<State, "DEFAULT"> & { [eyeKey]: true };
    const unitDefinition = {
        id: eye.id,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        occupancy: { slot: "OCCUPANT" },
        deployable: {
            placement: eye.position,
            placementRestrictions: [
                {
                    id: "silverash-the-reignfrost/no-eye-unit",
                    group: null,
                    value: { allows: () => false },
                },
            ],
            refund: null,
            retreatRestrictions: [],
        },
        hooks: Hooks.empty(),
    } as const;

    return initialCard({ definition, unitDefinition });
}
