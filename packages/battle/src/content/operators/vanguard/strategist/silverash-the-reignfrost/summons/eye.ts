import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import type { Deployment } from "../../../../../../core/battle/deployment/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import { Hooks } from "../../../../../../core/hook.js";
import { deploymentOf } from "../../../../../../core/unit/capability/classification/index.js";
import type { Unit } from "../../../../../../core/unit/index.js";
import { ownerOf, requireActiveOwner } from "../../../../common/summon-owner.js";
import type { Parameters } from "../parameters.js";

interface State {
    readonly exchanges: number;
    readonly affected: readonly Ref<cards.Card>[];
}

const ownerKey = Symbol("silverash-the-reignfrost/eye");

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
                ownerKey in card.definition && card.definition[ownerKey] === owner.reference,
        );
}

const locked: cards.DeploymentBehavior = { canDeploy: () => false, deploy: (battle) => battle };

export function provide(
    battle: BattleState,
    deployment: Ref<Deployment>,
    host: Ref<Unit>,
    eye: Parameters["eye"],
) {
    if (findEye(battle, host)) {
        return battle;
    }

    const owner = ownerOf(battle, host);
    const definition = {
        [ownerKey]: owner.reference,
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
        selectionRestrictions: [requireActiveOwner(owner)],
        deployment: locked,
        acceptsUnitPlacement: () => false,
        hooks: Hooks.empty(),
        initialize: (battle: BattleState) => ({
            state: battle,
            value: { affected: [], exchanges: 0 },
        }),
    } satisfies cards.Definition<State, "DEFAULT"> & { [ownerKey]: typeof owner.reference };
    const unitDefinition = {
        id: eye.id,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        occupancy: { slot: "OCCUPANT" },
        deployable: { placement: eye.position, refund: null, retreatRestrictions: [] },
        hooks: Hooks.empty(),
    } as const;
    const initialized = cards.initialize(battle, deployment, { definition, unitDefinition });

    return cards.add(initialized.state, initialized.value);
}
